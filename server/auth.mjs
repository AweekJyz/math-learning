import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const derive=promisify(scrypt);
const secret=()=>randomBytes(32).toString('base64url');
const digest=value=>createHash('sha256').update(value).digest('hex');
const options={N:32768,r:8,p:3,maxmem:64*1024*1024};
const normalize=v=>String(v??'').normalize('NFKC').trim().toLowerCase();
export const sessionSeconds=7*86400;
export const dataPath=()=>resolve(process.env.LEARNING_DATA||fileURLToPath(new URL('../runtime',import.meta.url)));
export function openAccounts(file=resolve(dataPath(),'accounts.sqlite')){
  mkdirSync(dirname(file),{recursive:true,mode:0o700});
  const db=new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;'+
    'CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, account TEXT NOT NULL UNIQUE, salt BLOB NOT NULL, verifier BLOB NOT NULL) STRICT;'+
    'CREATE TABLE IF NOT EXISTS activation (account TEXT PRIMARY KEY, digest TEXT NOT NULL UNIQUE, until INTEGER NOT NULL) STRICT;'+
    'CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id), until INTEGER NOT NULL) STRICT;');
  const get=db.prepare('SELECT * FROM members WHERE account=?');
  const lookup=db.prepare('SELECT id,account FROM sessions JOIN members ON members.id=sessions.member WHERE digest=? AND until>?');
  const pending=db.prepare('SELECT 1 FROM activation WHERE account=? AND digest=? AND until>?');
  const revoke=db.prepare('DELETE FROM sessions WHERE digest=?');
  const fake=randomBytes(16);
  function invite(name){
    const account=normalize(name);
    if(!/^[\p{L}\d][\p{L}\d_.@+-]{0,79}$/u.test(account)||get.get(account))throw Error('账号格式无效或已注册，未改动已有账号。');
    const code=secret();
    db.prepare('INSERT OR REPLACE INTO activation VALUES (?,?,?)').run(account,digest(code),Date.now()+86400000);
    return {account,code};
  }
  async function login({name,password,code,activate=false,previous}){
    const account=normalize(name);
    if(!account||account.length>80||typeof password!=='string'||password.length<12||Buffer.byteLength(password)>256)return null;
    let member=get.get(account);
    if(activate&&(member||!code||!pending.get(account,digest(code),Date.now())))return null;
    const salt=activate?randomBytes(16):member?.salt||fake;
    const verifier=await derive(password,salt,64,options);
    if(!activate&&(!member||!timingSafeEqual(verifier,member.verifier)))return null;
    db.exec('BEGIN IMMEDIATE');
    try{
      const now=Date.now();
      if(activate){
        if(!db.prepare('DELETE FROM activation WHERE account=? AND digest=? AND until>?').run(account,digest(code),now).changes){
          db.exec('ROLLBACK');return null;
        }
        member={id:randomBytes(16).toString('hex')};
        db.prepare('INSERT INTO members VALUES (?,?,?,?)').run(member.id,account,salt,verifier);
      }
      const token=secret();
      if(previous)revoke.run(digest(previous));
      db.prepare('DELETE FROM sessions WHERE until<=?').run(now);
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token),member.id,now+sessionSeconds*1000);
      db.exec('COMMIT');
      return token;
    }catch(err){db.exec('ROLLBACK');throw err}
  }
  return {invite,login,findSession:(token,now=Date.now())=>token&&lookup.get(digest(token),now),
    logout:token=>token&&revoke.run(digest(token)),hasMembers:()=>!!db.prepare('SELECT 1 FROM members LIMIT 1').get(),
    close:()=>db.close()};
}
