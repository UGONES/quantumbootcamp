import type {VercelRequest,VercelResponse} from "@vercel/node";
import {getDb,safeEqual} from "./_lib/payment";
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(req.method!=="GET")return res.status(405).json({error:"Method not allowed."});
 const secret=process.env.ADMIN_API_TOKEN||"";if(!secret||!safeEqual(secret,String(req.headers["x-admin-token"]||"")))return res.status(401).json({error:"Administrator authentication failed."});
 try{
  const sql=getDb();
  const summary=await sql`SELECT COUNT(*) FILTER(WHERE status='paid')::int AS paid,COUNT(*) FILTER(WHERE status='pending' AND hold_expires_at>now())::int AS pending,COUNT(*) FILTER(WHERE status='capacity_reached')::int AS capacity_reached FROM qe_bootcamp_registrations`;
  const rows=await sql`SELECT receipt_reference,full_name,email,phone,hours,amount_due,status,flutterwave_transaction_id,created_at FROM qe_bootcamp_registrations WHERE status IN ('paid','pending','capacity_reached') ORDER BY created_at DESC LIMIT 100`;
  return res.status(200).json({summary:summary[0],reservations:rows});
 }catch(e){return res.status(500).json({error:e instanceof Error?e.message:"Could not load reservation register."});}
}