import type {VercelRequest,VercelResponse} from "@vercel/node";
import {confirmPaidReservation,fetchFlutterwaveTransaction,getDb,readSignedReference} from "./_lib/payment";
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(req.method!=="POST")return res.status(405).json({error:"Method not allowed."});
 try{
  const b=typeof req.body==="string"?JSON.parse(req.body):(req.body||{}),id=String(b.transaction_id||b.transactionId||""),ref=String(b.tx_ref||b.txRef||""),secret=process.env.FLW_SECRET_KEY||"";
  const signed=readSignedReference(ref,secret);if(!/^\\d{1,24}$/.test(id)||!signed)return res.status(400).json({verified:false,error:"Valid transaction ID and signed payment reference are required."});
  const tx=await fetchFlutterwaveTransaction(id);if(String(tx.id)!==id||tx.tx_ref!==ref)return res.status(400).json({verified:false,error:"Transaction does not match this reservation."});
  const confirmed=await confirmPaidReservation(tx,ref,signed);
  if(confirmed.result_status!=="paid"||!confirmed.receipt_reference)return res.status(409).json({verified:false,error:"Payment could not be allocated to a seat. Contact the organiser with your transaction ID."});
  const sql=getDb(),rows=await sql`SELECT full_name,email,phone,hours FROM qe_bootcamp_registrations WHERE registration_id=${signed.id} LIMIT 1`,r=rows[0] as any;
  if(!r)return res.status(404).json({verified:false,error:"Registration record not found."});
  return res.status(200).json({verified:true,status:"paid",receiptReference:confirmed.receipt_reference,transactionId:String(tx.id),transactionReference:ref,amount:Number(tx.amount),currency:tx.currency,hours:Number(r.hours),paymentType:tx.payment_type||"Flutterwave",customer:{name:r.full_name,email:r.email,phone:r.phone}});
 }catch(e){return res.status(402).json({verified:false,error:e instanceof Error?e.message:"Payment verification failed."});}
}