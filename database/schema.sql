-- Quantum Eagles Bootcamp PostgreSQL schema.
-- Run this complete file in the Neon SQL Editor before deploying the application.
-- Safe to re-run: tables, indexes, columns and functions use IF NOT EXISTS / CREATE OR REPLACE.

CREATE TABLE IF NOT EXISTS qe_bootcamp_registrations (
  registration_id text PRIMARY KEY,
  tx_ref text NOT NULL UNIQUE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  hours integer NOT NULL CHECK (hours BETWEEN 1 AND 60),
  amount_due numeric(12,2) NOT NULL CHECK (amount_due > 0),
  amount_paid numeric(12,2),
  registration_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','paid','failed','capacity_reached')),
  receipt_reference text UNIQUE,
  flutterwave_transaction_id text UNIQUE,
  currency text,
  payment_type text,
  hold_expires_at timestamptz NOT NULL DEFAULT (now() + interval '2 hours'),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);

-- Upgrade an earlier v1.1 database without deleting existing registrations.
ALTER TABLE qe_bootcamp_registrations
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12,2);

CREATE INDEX IF NOT EXISTS qe_bootcamp_status_created_idx
  ON qe_bootcamp_registrations(status, created_at DESC);
CREATE INDEX IF NOT EXISTS qe_bootcamp_hold_expiry_idx
  ON qe_bootcamp_registrations(status, hold_expires_at);
CREATE INDEX IF NOT EXISTS qe_bootcamp_email_created_idx
  ON qe_bootcamp_registrations(email, created_at DESC);

-- Store only an HMAC fingerprint of the requesting IP for short-lived abuse controls.
CREATE TABLE IF NOT EXISTS qe_bootcamp_rate_limits (
  fingerprint text NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS qe_bootcamp_rate_limits_lookup_idx
  ON qe_bootcamp_rate_limits(fingerprint, attempted_at DESC);

CREATE OR REPLACE FUNCTION qe_check_bootcamp_rate_limit(
  p_fingerprint text,
  p_max_attempts integer DEFAULT 5,
  p_window_minutes integer DEFAULT 15
) RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
  attempts integer;
BEGIN
  IF p_fingerprint IS NULL OR p_fingerprint !~ '^[a-f0-9]{64}$' OR
     p_max_attempts < 1 OR p_window_minutes < 1 THEN
    RAISE EXCEPTION 'Invalid registration rate-limit parameters';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_fingerprint)::bigint);
  DELETE FROM qe_bootcamp_rate_limits WHERE attempted_at < now() - interval '1 day';

  SELECT COUNT(*) INTO attempts
  FROM qe_bootcamp_rate_limits
  WHERE fingerprint = p_fingerprint
    AND attempted_at > now() - make_interval(mins => p_window_minutes);

  IF attempts >= p_max_attempts THEN
    RETURN false;
  END IF;

  INSERT INTO qe_bootcamp_rate_limits(fingerprint) VALUES (p_fingerprint);
  RETURN true;
END;
$$;

-- One global transaction-scoped advisory lock serializes seat allocation.
-- A seat is occupied by a paid registration or an unexpired pending checkout.
CREATE OR REPLACE FUNCTION qe_create_pending_reservation(
  p_registration_id text,
  p_tx_ref text,
  p_full_name text,
  p_email text,
  p_phone text,
  p_hours integer,
  p_amount_due numeric,
  p_payload jsonb
) RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  active_count integer;
BEGIN
  IF p_hours IS NULL OR p_hours < 1 OR p_hours > 60 THEN
    RAISE EXCEPTION 'Hours must be between 1 and 60';
  END IF;
  IF p_amount_due IS NULL OR
     p_amount_due <> CEIL(100000::numeric * p_hours / 60) THEN
    RAISE EXCEPTION 'Reservation amount must equal the whole-naira programme price for the selected hours';
  END IF;

  PERFORM pg_advisory_xact_lock(72026001);

  SELECT COUNT(*) INTO active_count
  FROM qe_bootcamp_registrations
  WHERE status = 'paid'
     OR (status = 'pending' AND hold_expires_at > now());

  IF active_count >= 50 THEN
    RETURN 'full';
  END IF;

  INSERT INTO qe_bootcamp_registrations (
    registration_id, tx_ref, full_name, email, phone, hours, amount_due,
    registration_payload, status, hold_expires_at
  ) VALUES (
    p_registration_id, p_tx_ref, p_full_name, p_email, p_phone, p_hours,
    p_amount_due, COALESCE(p_payload, '{}'::jsonb), 'pending', now() + interval '2 hours'
  );

  RETURN 'created';
END;
$$;

CREATE OR REPLACE FUNCTION qe_confirm_paid_reservation(
  p_registration_id text,
  p_tx_ref text,
  p_transaction_id text,
  p_amount numeric,
  p_currency text,
  p_payment_type text
) RETURNS TABLE(result_status text, receipt_reference text)
LANGUAGE plpgsql
AS $$
DECLARE
  current_status text;
  current_receipt text;
  current_transaction_id text;
  current_amount_due numeric(12,2);
  active_other_count integer;
  generated_receipt text;
BEGIN
  PERFORM pg_advisory_xact_lock(72026001);

  SELECT r.status, r.receipt_reference, r.flutterwave_transaction_id, r.amount_due
    INTO current_status, current_receipt, current_transaction_id, current_amount_due
  FROM qe_bootcamp_registrations AS r
  WHERE r.registration_id = p_registration_id AND r.tx_ref = p_tx_ref
  FOR UPDATE;

  IF current_status IS NULL THEN
    RAISE EXCEPTION 'No matching registration exists for this payment reference';
  END IF;

  IF p_transaction_id IS NULL OR p_transaction_id !~ '^[0-9]{1,24}$' THEN
    RAISE EXCEPTION 'Invalid Flutterwave transaction ID';
  END IF;
  IF upper(COALESCE(p_currency, '')) <> 'NGN' THEN
    RAISE EXCEPTION 'Only NGN payments can confirm a reservation';
  END IF;
  IF p_amount IS NULL OR p_amount < current_amount_due THEN
    RAISE EXCEPTION 'Payment is below the required reservation amount';
  END IF;

  IF current_status = 'paid' THEN
    IF current_transaction_id <> p_transaction_id THEN
      RAISE EXCEPTION 'This reservation has already been confirmed by a different transaction';
    END IF;
    -- Backfill amount_paid for paid rows created under the earlier v1.1 schema.
    UPDATE qe_bootcamp_registrations
    SET amount_paid = COALESCE(amount_paid, p_amount),
        currency = COALESCE(currency, upper(p_currency)),
        payment_type = COALESCE(payment_type, p_payment_type)
    WHERE registration_id = p_registration_id;
    RETURN QUERY SELECT 'paid'::text, current_receipt;
    RETURN;
  END IF;

  IF current_transaction_id IS NOT NULL AND current_transaction_id <> p_transaction_id THEN
    RAISE EXCEPTION 'A different Flutterwave transaction is already linked to this reservation';
  END IF;

  SELECT COUNT(*) INTO active_other_count
  FROM qe_bootcamp_registrations
  WHERE registration_id <> p_registration_id
    AND (status = 'paid' OR (status = 'pending' AND hold_expires_at > now()));

  IF active_other_count >= 50 THEN
    UPDATE qe_bootcamp_registrations
    SET status = 'capacity_reached',
        amount_paid = p_amount,
        flutterwave_transaction_id = p_transaction_id,
        currency = upper(p_currency),
        payment_type = p_payment_type
    WHERE registration_id = p_registration_id;

    RETURN QUERY SELECT 'capacity_reached'::text, NULL::text;
    RETURN;
  END IF;

  generated_receipt := 'QE-R-' || upper(substr(p_registration_id, 1, 12));

  UPDATE qe_bootcamp_registrations
  SET status = 'paid',
      receipt_reference = generated_receipt,
      amount_paid = p_amount,
      flutterwave_transaction_id = p_transaction_id,
      currency = upper(p_currency),
      payment_type = p_payment_type,
      paid_at = COALESCE(paid_at, now())
  WHERE registration_id = p_registration_id;

  RETURN QUERY SELECT 'paid'::text, generated_receipt;
END;
$$;
