import pg from 'pg';
import {handler} from '../lib/portal.mjs';
export const pool=new pg.Pool({connectionString:process.env.YONETIR_DATABASE_URL,ssl:{rejectUnauthorized:true},max:3,idleTimeoutMillis:10000,connectionTimeoutMillis:10000});
export default handler(pool);
