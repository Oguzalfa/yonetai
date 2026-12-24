import portal from './portal.mjs';
export default function clock(req,res){
  if(req.method!=='GET'||!process.env.CRON_SECRET||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET)return res.status(403).end();
  return portal({...req,headers:req.headers,method:'GET',query:{cron:'1'}},res);
}
