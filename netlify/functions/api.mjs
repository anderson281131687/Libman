import pg from 'pg';
const { Pool, types } = pg;
types.setTypeParser(1082, (v) => v); // keep DATE columns as 'YYYY-MM-DD' strings
let pool;
function db(){
  if(!process.env.DATABASE_URL) throw new Error('Missing DATABASE_URL. Run neon env pull or configure DATABASE_URL in Netlify.');
  if(!pool) pool=new Pool({
    connectionString:process.env.DATABASE_URL,
    max:5,
    idleTimeoutMillis:10000,
    connectionTimeoutMillis:10000,
    ssl:process.env.NODE_ENV==='development'?undefined:{rejectUnauthorized:true}
  });
  return pool;
}
function pgSql(source){
  let index=0;
  return source.replace(/\?/g,()=>`$${++index}`);
}
function json(body, options = {}) {
  return new Response(JSON.stringify(body), {
    status: options.status || 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(options.headers || {}) }
  });
}
const ok=(data,statusCode=200)=>json(data,{status:statusCode});
const bad=(message,statusCode=400)=>ok({error:message},statusCode);
const s=(v)=>String(v??'').trim();
export default async (req)=>{
 try{
  const url=new URL(req.url); const path=url.pathname.split('/').filter(Boolean).at(-1)||'dashboard'; const method=req.method;
  if(method==='OPTIONS') return ok({ok:true});
  const key=process.env.LIBRARY_ADMIN_KEY;
  if(!key) return bad('Set LIBRARY_ADMIN_KEY in Netlify environment variables before using the library.',503);
  if(req.headers.get('x-admin-key')!==key) return bad('Admin key is missing or incorrect.',401);
  const q={
   query:async(sql,values=[])=>{const result=await db().query(pgSql(sql),values);return {rows:result.rows,rowCount:result.rowCount??0};},
   connect:async()=>{const client=await db().connect();return {query:(sql,values=[])=>client.query(pgSql(sql),values),release:()=>client.release()};}
  };
  if(method==='GET'){
   if(path==='dashboard'){
    const [books,members,loans,overdue,fines,reservations,recent]=await Promise.all([
     q.query('SELECT COUNT(*) AS total, COUNT(DISTINCT "Book_ID") AS titles FROM "BookCopy"'),
     q.query('SELECT COUNT(*) AS total FROM "Member"'),
     q.query('SELECT COUNT(*) AS total FROM "Borrow" WHERE "Return_Date" IS NULL'),
     q.query('SELECT COUNT(*) AS total FROM "Borrow" WHERE "Return_Date" IS NULL AND "Due_Date" < CURRENT_DATE'),
     q.query('SELECT COALESCE(SUM("Amount"),0) AS total FROM "Fine" WHERE "Payment_Status"=\'Unpaid\''),
     q.query('SELECT COUNT(*) AS total FROM "Reservation" WHERE "Reservation_Status"=\'Pending\''),
     q.query('SELECT br."Borrow_ID",m."Name" AS member,b."Title" AS title,br."Issue_Date",br."Due_Date",br."Return_Date",CASE WHEN br."Return_Date" IS NOT NULL THEN \'Returned\' WHEN br."Due_Date"<CURRENT_DATE THEN \'Overdue\' ELSE \'On loan\' END AS status FROM "Borrow" br JOIN "Member" m ON m."Member_ID"=br."Member_ID" JOIN "BookCopy" c ON c."Copy_ID"=br."Copy_ID" JOIN "Book" b ON b."Book_ID"=c."Book_ID" ORDER BY br."Issue_Date" DESC,br."Borrow_ID" DESC LIMIT 7')
    ]);
    return ok({stats:{copies:Number(books.rows[0].total),titles:Number(books.rows[0].titles),members:Number(members.rows[0].total),activeLoans:Number(loans.rows[0].total),overdue:Number(overdue.rows[0].total),unpaidFines:Number(fines.rows[0].total),pendingReservations:Number(reservations.rows[0].total)},recent:recent.rows});
   }
   if(path==='books') return ok((await q.query(`SELECT b."Book_ID",b."Title",b."ISBN",b."Category",b."Location",p."Name" AS publisher,COALESCE(STRING_AGG(DISTINCT a."Name", ', '),'—') AS authors,COUNT(DISTINCT c."Copy_ID") AS copies,COUNT(DISTINCT CASE WHEN c."Copy_Status"='Available' THEN c."Copy_ID" END) AS available FROM "Book" b LEFT JOIN "Publisher" p ON p."Publisher_ID"=b."Publisher_ID" LEFT JOIN "BookAuthor" ba ON ba."Book_ID"=b."Book_ID" LEFT JOIN "Author" a ON a."Author_ID"=ba."Author_ID" LEFT JOIN "BookCopy" c ON c."Book_ID"=b."Book_ID" GROUP BY b."Book_ID",p."Name" ORDER BY b."Title"`)).rows);
   if(path==='members') return ok((await q.query(`SELECT m."Member_ID",m."Name",m."Email",m."Phone_No",m."Address",COUNT(DISTINCT br."Borrow_ID") AS borrow_count,COUNT(DISTINCT CASE WHEN br."Return_Date" IS NULL THEN br."Borrow_ID" END) AS active_loans FROM "Member" m LEFT JOIN "Borrow" br ON br."Member_ID"=m."Member_ID" GROUP BY m."Member_ID" ORDER BY m."Name"`)).rows);
   if(path==='loans') return ok((await q.query(`SELECT br."Borrow_ID",br."Member_ID",m."Name" AS member,br."Copy_ID",b."Title" AS title,br."Issue_Date",br."Due_Date",br."Return_Date",CASE WHEN br."Return_Date" IS NOT NULL THEN 'Returned' WHEN br."Due_Date"<CURRENT_DATE THEN 'Overdue' ELSE 'On loan' END AS status FROM "Borrow" br JOIN "Member" m ON m."Member_ID"=br."Member_ID" JOIN "BookCopy" c ON c."Copy_ID"=br."Copy_ID" JOIN "Book" b ON b."Book_ID"=c."Book_ID" ORDER BY br."Issue_Date" DESC`)).rows);
   if(path==='reservations') return ok((await q.query(`SELECT r."Reservation_ID",r."Reservation_Date",r."Reservation_Status",m."Name" AS member,b."Title" AS title FROM "Reservation" r JOIN "Member" m ON m."Member_ID"=r."Member_ID" JOIN "Book" b ON b."Book_ID"=r."Book_ID" ORDER BY r."Reservation_Date" DESC`)).rows);
   if(path==='fines') return ok((await q.query(`SELECT f."Fine_ID",f."Member_ID",m."Name" AS member,f."Fine_Type",f."Amount",f."Payment_Status",f."Borrow_ID" FROM "Fine" f JOIN "Member" m ON m."Member_ID"=f."Member_ID" ORDER BY f."Payment_Status",f."Fine_ID" DESC`)).rows);
   if(path==='lookups') {const [members,books,copies,publishers]=await Promise.all([q.query('SELECT "Member_ID","Name" FROM "Member" ORDER BY "Name"'),q.query('SELECT "Book_ID","Title" FROM "Book" ORDER BY "Title"'),q.query(`SELECT "Copy_ID","Book_ID" FROM "BookCopy" WHERE "Copy_Status"='Available' ORDER BY "Copy_ID"`),q.query('SELECT "Publisher_ID","Name" FROM "Publisher" ORDER BY "Name"')]);return ok({members:members.rows,books:books.rows,copies:copies.rows,publishers:publishers.rows});}
   return bad('Endpoint not found.',404);
  }
  const body=await req.json().catch(()=>({}));
  if(method==='POST'&&path==='members'){
   const id=s(body.id),name=s(body.name),email=s(body.email),phone=s(body.phone),address=s(body.address);if(!id||!name)return bad('Member ID and name are required.');
   await q.query('INSERT INTO "Member"("Member_ID","Name","Email","Phone_No","Address") VALUES(?,?,?,?,?)',[id,name,email||null,phone||null,address||null]);return ok({message:'Member added.'},201);
  }
  if(method==='POST'&&path==='books'){
   const {id,title,publisherId,isbn,category,location,copies}=body;if(!s(id)||!s(title)||!s(publisherId))return bad('Book ID, title and publisher are required.');if(s(id).length>10)return bad('Book ID can be at most 10 characters so copy IDs fit the database.');
   const client=await q.connect();try{await client.query('START TRANSACTION');await client.query('INSERT INTO "Book"("Book_ID","Publisher_ID","Title","ISBN","Category","Location") VALUES(?,?,?,?,?,?)',[s(id),s(publisherId),s(title),s(isbn)||null,s(category)||null,s(location)||null]);for(let i=0;i<Math.max(0,Math.min(100,Number(copies)||0));i++)await client.query('INSERT INTO "BookCopy"("Copy_ID","Book_ID","Copy_Status","Cost") VALUES(?,?,\'Available\',?)',[`${s(id)}-C${String(i+1).padStart(3,'0')}`,s(id),0]);await client.query('COMMIT');}catch(e){await client.query('ROLLBACK');throw e;}finally{await client.release();}return ok({message:'Book added.'},201);
  }
  if(method==='POST'&&path==='loans'){
   const {memberId,copyId,dueDate}=body;if(!s(memberId)||!s(copyId)||!s(dueDate))return bad('Member, copy and due date are required.');
   const client=await q.connect();try{await client.query('START TRANSACTION');const c=await client.query('SELECT "Copy_Status" FROM "BookCopy" WHERE "Copy_ID"=? FOR UPDATE',[s(copyId)]);if(!c.rowCount||c.rows[0].Copy_Status!=='Available')throw new Error('That copy is not available.');const id=`BR-${Date.now()}`;const today=new Date().toISOString().slice(0,10);if(s(dueDate)<=today)throw new Error('Due date must be after today.');await client.query('INSERT INTO "Borrow"("Borrow_ID","Member_ID","Copy_ID","Issue_Date","Due_Date") VALUES(?,?,?,?,?)',[id,s(memberId),s(copyId),today,s(dueDate)]);await client.query('UPDATE "BookCopy" SET "Copy_Status"=\'Borrowed\' WHERE "Copy_ID"=?',[s(copyId)]);await client.query('COMMIT');}catch(e){await client.query('ROLLBACK');throw e;}finally{await client.release();}return ok({message:'Book issued.'},201);
  }
  if(method==='POST'&&path==='return'){
   const id=s(body.borrowId);const client=await q.connect();try{await client.query('START TRANSACTION');const r=await client.query('SELECT "Copy_ID","Return_Date" FROM "Borrow" WHERE "Borrow_ID"=? FOR UPDATE',[id]);if(!r.rowCount)throw new Error('Loan not found.');if(r.rows[0].Return_Date)throw new Error('This book has already been returned.');await client.query('UPDATE "Borrow" SET "Return_Date"=CURRENT_DATE WHERE "Borrow_ID"=?',[id]);await client.query('UPDATE "BookCopy" SET "Copy_Status"=\'Available\' WHERE "Copy_ID"=? AND "Copy_Status"=\'Borrowed\'',[r.rows[0].Copy_ID]);await client.query('COMMIT');}catch(e){await client.query('ROLLBACK');throw e;}finally{await client.release();}return ok({message:'Book returned.'});
  }
  if(method==='POST'&&path==='reservations'){
   const {memberId,bookId}=body;if(!s(memberId)||!s(bookId))return bad('Member and book are required.');await q.query('INSERT INTO "Reservation"("Reservation_ID","Member_ID","Book_ID","Reservation_Date","Reservation_Status") VALUES(?,?,?,CURRENT_DATE,\'Pending\')',[`R${Date.now().toString(36).toUpperCase()}`,s(memberId),s(bookId)]);return ok({message:'Reservation created.'},201);
  }
  if(method==='POST'&&path==='fine-payment'){
   const id=s(body.fineId);const client=await q.connect();try{await client.query('START TRANSACTION');const f=await client.query('SELECT "Member_ID","Amount","Payment_Status" FROM "Fine" WHERE "Fine_ID"=? FOR UPDATE',[id]);if(!f.rowCount)throw new Error('Fine not found.');if(f.rows[0].Payment_Status==='Paid')throw new Error('Fine is already paid.');await client.query('UPDATE "Fine" SET "Payment_Status"=\'Paid\' WHERE "Fine_ID"=?',[id]);await client.query('INSERT INTO "Payment"("Payment_ID","Member_ID","Payment_Reason","Fine_ID","Amount","Payment_Date","Payment_Status") VALUES(?,?,\'Fine Payment\',?,?,CURRENT_DATE,\'Completed\')',[`PY-${Date.now()}`,f.rows[0].Member_ID,id,f.rows[0].Amount]);await client.query('COMMIT');}catch(e){await client.query('ROLLBACK');throw e;}finally{await client.release();}return ok({message:'Fine marked as paid and payment recorded.'});
  }
  return bad('Endpoint not found.',404);
 }catch(e){console.error(e);const msg=['23505'].includes(e.code)?'A record with this ID or unique value already exists.':['23503'].includes(e.code)?'A linked record does not exist.':e.message||'Unexpected server error.';return bad(msg,500);}
};
