import {openAccounts} from './auth.mjs';
process.umask(0o077);
const db=openAccounts();
try{
  const [op,account]=process.argv.slice(2);
  if(op==='status')console.log(db.hasMembers()?'active':'empty');
  else if(op==='invite'&&account){
    console.log(JSON.stringify(db.invite(account)));
  }else throw Error('用法：node server/admin.mjs invite 用户名 或 node server/admin.mjs status');
}catch(err){console.error(err.message);process.exitCode=1}
finally{db.close()}
