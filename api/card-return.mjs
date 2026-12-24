import {pool} from './portal.mjs';
import {enabled,reconcile} from '../lib/checkout.mjs';
export default async function callback(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='POST'||!enabled())return res.status(404).end();
 const token=typeof req.body==='string'?new URLSearchParams(req.body).get('token'):req.body?.token;
 let db,state='pending';
 try{
   db=await pool.connect();
   state=await reconcile(async(s,args)=>(await db.query(s,args)).rows,token);
 }catch{await db?.query('rollback').catch(()=>{})}
 finally{db?.release()}
 if(state==='unknown')return res.status(400).end();
 res.setHeader('Location','https://yonetai.vercel.app/?kart=kontrol#dues');
 return res.status(303).end();
}
