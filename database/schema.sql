-- Run once in the Neon PostgreSQL SQL Editor before deployment.
CREATE TABLE IF NOT EXISTS qe_bootcamp_registrations (
 registration_id text PRIMARY KEY, tx_ref text NOT NULL UNIQUE,
 full_name text NOT NULL, email text NOT NULL, phone text NOT NULL,
 hours integer NOT NULL CHECK(hours BETWEEN 1 AND 60), amount_due numeric(12,2) NOT NULL,
 registration_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','paid','failed','capacity_reached')),
 receipt_reference text UNIQUE, flutterwave_transaction_id text UNIQUE,
 currency text, payment_type text,
 hold_expires_at timestamptz NOT NULL DEFAULT(now()+interval '2 hours'),
 created_at timestamptz NOT NULL DEFAULT now(), paid_at timestamptz
);
CREATE INDEX IF NOT EXISTS qe_bootcamp_status_created_idx ON qe_bootcamp_registrations(status,created_at DESC);
CREATE OR REPLACE FUNCTION qe_create_pending_reservation(
 p_registration_id text,p_tx_ref text,p_full_name text,p_email text,p_phone text,
 p_hours integer,p_amount_due numeric,p_payload jsonb
) RETURNS text LANGUAGE plpgsql AS $$
DECLARE active_count integer;
BEGIN
 PERFORM pg_advisory_xact_lock(72026001);
 SELECT COUNT(*) INTO active_count FROM qe_bootcamp_registrations
 WHERE status='paid' OR(status='pending' AND hold_expires_at>now());
 IF active_count>=50 THEN RETURN 'full'; END IF;
 INSERT INTO qe_bootcamp_registrations(registration_id,tx_ref,full_name,email,phone,hours,amount_due,registration_payload,status,hold_expires_at)
 VALUES(p_registration_id,p_tx_ref,p_full_name,p_email,p_phone,p_hours,p_amount_due,COALESCE(p_payload,'{}'::jsonb),'pending',now()+interval '2 hours');
 RETURN 'created';
END;$$;
CREATE OR REPLACE FUNCTION qe_confirm_paid_reservation(
 p_registration_id text,p_tx_ref text,p_transaction_id text,p_amount numeric,p_currency text,p_payment_type text
) RETURNS TABLE(result_status text,receipt_reference text) LANGUAGE plpgsql AS $$
DECLARE current_status text; current_receipt text; active_other_count integer; generated_receipt text;
BEGIN
 PERFORM pg_advisory_xact_lock(72026001);
 SELECT status,qe_bootcamp_registrations.receipt_reference INTO current_status,current_receipt
 FROM qe_bootcamp_registrations WHERE registration_id=p_registration_id AND tx_ref=p_tx_ref FOR UPDATE;
 IF current_status IS NULL THEN RAISE EXCEPTION 'No matching registration exists for this payment reference'; END IF;
 IF current_status='paid' THEN RETURN QUERY SELECT 'paid'::text,current_receipt; RETURN; END IF;
 SELECT COUNT(*) INTO active_other_count FROM qe_bootcamp_registrations
 WHERE registration_id<>p_registration_id AND(status='paid' OR(status='pending' AND hold_expires_at>now()));
 IF active_other_count>=50 THEN
  UPDATE qe_bootcamp_registrations SET status='capacity_reached',flutterwave_transaction_id=p_transaction_id,currency=p_currency,payment_type=p_payment_type WHERE registration_id=p_registration_id;
  RETURN QUERY SELECT 'capacity_reached'::text,NULL::text; RETURN;
 END IF;
 generated_receipt:='QE-R-'||upper(substr(p_registration_id,1,12));
 UPDATE qe_bootcamp_registrations SET status='paid',receipt_reference=generated_receipt,flutterwave_transaction_id=p_transaction_id,currency=p_currency,payment_type=p_payment_type,paid_at=now()
 WHERE registration_id=p_registration_id;
 RETURN QUERY SELECT 'paid'::text,generated_receipt;
END;$$;
