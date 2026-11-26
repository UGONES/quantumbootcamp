import type {VercelRequest,VercelResponse} from "@vercel/node";
import {confirmPaidReservation,fetchFlutterwaveTransaction,getDb,readSignedReference,safeEqual} from "./_lib/payment";
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(req.method!=="POST")return res.status(405).json({error:"Method not allowed."});
 const secret=process.env.ADMIN_API_TOKEN||"";if(!secret||!safeEqual(secret,String(req.headers["x-admin-token"]||"")))return res.status(401).json({error:"Administrator authentication failed."});
 try{
  const b=typeof req.body==="string"?JSON.parse(req.body):(req.body||{}),receipt=String(b.receipt_reference||"").trim(),id=String(b.transaction_id||"").trim(),sql=getDb();
  let tx:any,ref="";
  if(id){tx=await fetchFlutterwaveTransaction(id);ref=String(tx.tx_ref||"");}
  else if(receipt){const found=await sql`SELECT flutterwave_transaction_id,tx_ref FROM qe_bootcamp_registrations WHERE receipt_reference=${receipt} LIMIT 1`;
   if(!found[0])return res.status(404).json({verified:false,error:"Receipt reference not found in the Quantum Eagles register."});
   ref=String(found[0].tx_ref);tx=await fetchFlutterwaveTransaction(String(found[0].flutterwave_transaction_id));
  }else return res.status(400).json({error:"Enter a receipt reference or Flutterwave transaction ID."});
  const signed=readSignedReference(ref,process.env.FLW_SECRET_KEY||"");if(!signed)return res.status(400).json({verified:false,error:"Not a valid Quantum Eagles payment reference."});
  const linked=await sql`SELECT registration_id FROM qe_bootcamp_registrations WHERE registration_id=${signed.id} AND tx_ref=${ref} LIMIT 1`;
  if(!linked[0])return res.status(404).json({verified:false,error:"Transaction is not linked to a Quantum Eagles registration."});
  const result=await confirmPaidReservation(tx,ref,signed);
  const rows=await sql`SELECT receipt_reference,full_name,email,phone,hours,amount_due,status,created_at FROM qe_bootcamp_registrations WHERE registration_id=${signed.id} LIMIT 1`,r=rows[0] as any;
  return res.status(200).json({verified:result.result_status==="paid"&&!!result.receipt_reference,status:result.result_status,receiptReference:result.receipt_reference,student:{name:r.full_name,email:r.email,phone:r.phone},hours:Number(r.hours),amountDue:Number(r.amount_due),amountPaid:Number(tx.amount),currency:tx.currency,paymentType:tx.payment_type||"Flutterwave",transactionId:String(tx.id),transactionReference:ref,registeredAt:r.created_at});
 }catch(e){return res.status(400).json({verified:false,error:e instanceof Error?e.message:"Verification failed."});}
}