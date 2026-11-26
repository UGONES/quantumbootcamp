import type {VercelRequest,VercelResponse} from "@vercel/node";
import {confirmPaidReservation,fetchFlutterwaveTransaction,readSignedReference} from "./_lib/payment";
export default async function handler(req:VercelRequest,res:VercelResponse){
 if(req.method!=="POST")return res.status(405).send("Method not allowed.");
 const key=process.env.FLW_SECRET_KEY||"",hash=process.env.FLW_SECRET_HASH||"";
 if(!key||!hash||req.headers["verif-hash"]!==hash)return res.status(401).send("Invalid webhook signature.");
 try{
  const b=typeof req.body==="string"?JSON.parse(req.body):(req.body||{}),id=String(b.data?.id||""),ref=String(b.data?.tx_ref||""),signed=readSignedReference(ref,key);
  if(!/^\\d{1,24}$/.test(id)||!signed)return res.status(200).send("Ignored.");
  const tx=await fetchFlutterwaveTransaction(id);await confirmPaidReservation(tx,ref,signed);return res.status(200).send("Verified.");
 }catch{return res.status(500).send("Verification temporarily unavailable.");}
}