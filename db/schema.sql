-- PostgreSQL schema for Haven Library Management System (Neon)
CREATE TABLE IF NOT EXISTS "Member" (
  "Member_ID" VARCHAR(12) PRIMARY KEY, "Name" VARCHAR(60), "Email" VARCHAR(80) UNIQUE,
  "Phone_No" VARCHAR(15) UNIQUE, "Address" VARCHAR(100)
);
CREATE TABLE IF NOT EXISTS "MembershipType" (
  "MembershipType_ID" VARCHAR(10) PRIMARY KEY, "Membership_Name" VARCHAR(20) UNIQUE,
  "Fee" NUMERIC(10,2) NOT NULL
);
CREATE TABLE IF NOT EXISTS "MembershipCard" (
  "Card_ID" VARCHAR(12) PRIMARY KEY, "Member_ID" VARCHAR(12) NOT NULL,
  "MembershipType_ID" VARCHAR(10) NOT NULL, "Issue_Date" DATE NOT NULL, "Expiry_Date" DATE NOT NULL,
  CHECK ("Expiry_Date" > "Issue_Date"),
  FOREIGN KEY ("Member_ID") REFERENCES "Member"("Member_ID"),
  FOREIGN KEY ("MembershipType_ID") REFERENCES "MembershipType"("MembershipType_ID")
);
CREATE TABLE IF NOT EXISTS "Department" (
  "Dept_ID" VARCHAR(4) PRIMARY KEY, "Name" VARCHAR(60), "Description" VARCHAR(1000),
  "Budget_Allocated" NUMERIC(12,2)
);
CREATE TABLE IF NOT EXISTS "Employee" (
  "Employee_ID" VARCHAR(10) PRIMARY KEY, "Dept_ID" VARCHAR(4), "Name" VARCHAR(60),
  "Phone_No" VARCHAR(15), "Email" VARCHAR(100) UNIQUE, "Address" VARCHAR(120), "Designation" VARCHAR(40),
  FOREIGN KEY ("Dept_ID") REFERENCES "Department"("Dept_ID")
);
CREATE TABLE IF NOT EXISTS "Salary" (
  "Salary_ID" VARCHAR(10) PRIMARY KEY, "Employee_ID" VARCHAR(10), "Payment_Date" DATE,
  "Net_Salary" NUMERIC(10,2) CHECK ("Net_Salary" > 0),
  FOREIGN KEY ("Employee_ID") REFERENCES "Employee"("Employee_ID")
);
CREATE TABLE IF NOT EXISTS "Publisher" (
  "Publisher_ID" VARCHAR(10) PRIMARY KEY, "Name" VARCHAR(80), "Address" VARCHAR(100),
  "Phone_No" VARCHAR(20), "Email" VARCHAR(100)
);
CREATE TABLE IF NOT EXISTS "Author" (
  "Author_ID" VARCHAR(10) PRIMARY KEY, "Name" VARCHAR(60), "Country" VARCHAR(40), "Address" VARCHAR(120)
);
CREATE TABLE IF NOT EXISTS "Book" (
  "Book_ID" VARCHAR(12) PRIMARY KEY, "Publisher_ID" VARCHAR(10) NOT NULL,
  "Title" VARCHAR(120) NOT NULL, "ISBN" VARCHAR(20) UNIQUE, "Category" VARCHAR(30), "Location" VARCHAR(30),
  FOREIGN KEY ("Publisher_ID") REFERENCES "Publisher"("Publisher_ID")
);
CREATE INDEX IF NOT EXISTS idx_book_title ON "Book"("Title");
CREATE TABLE IF NOT EXISTS "BookAuthor" (
  "Book_ID" VARCHAR(12) NOT NULL, "Author_ID" VARCHAR(10) NOT NULL,
  PRIMARY KEY ("Book_ID", "Author_ID"),
  FOREIGN KEY ("Book_ID") REFERENCES "Book"("Book_ID"),
  FOREIGN KEY ("Author_ID") REFERENCES "Author"("Author_ID")
);
CREATE TABLE IF NOT EXISTS "BookCopy" (
  "Copy_ID" VARCHAR(15) PRIMARY KEY, "Book_ID" VARCHAR(12) NOT NULL,
  "Copy_Status" VARCHAR(20) NOT NULL CHECK ("Copy_Status" IN ('Available','Borrowed','Damaged','Lost')),
  "Cost" NUMERIC(10,2) NOT NULL, FOREIGN KEY ("Book_ID") REFERENCES "Book"("Book_ID")
);
CREATE TABLE IF NOT EXISTS "Borrow" (
  "Borrow_ID" VARCHAR(20) PRIMARY KEY, "Member_ID" VARCHAR(12) NOT NULL, "Copy_ID" VARCHAR(15) NOT NULL,
  "Issue_Date" DATE NOT NULL, "Due_Date" DATE NOT NULL, "Return_Date" DATE,
  CHECK ("Due_Date" > "Issue_Date"), CHECK ("Return_Date" IS NULL OR "Return_Date" >= "Issue_Date"),
  FOREIGN KEY ("Member_ID") REFERENCES "Member"("Member_ID"),
  FOREIGN KEY ("Copy_ID") REFERENCES "BookCopy"("Copy_ID")
);
CREATE INDEX IF NOT EXISTS idx_borrow_member ON "Borrow"("Member_ID");
CREATE INDEX IF NOT EXISTS idx_borrow_copy ON "Borrow"("Copy_ID");
CREATE TABLE IF NOT EXISTS "Reservation" (
  "Reservation_ID" VARCHAR(12) PRIMARY KEY, "Member_ID" VARCHAR(12) NOT NULL,
  "Book_ID" VARCHAR(12) NOT NULL, "Reservation_Date" DATE NOT NULL,
  "Reservation_Status" VARCHAR(20) NOT NULL DEFAULT 'Pending'
    CHECK ("Reservation_Status" IN ('Pending','Fulfilled','Cancelled')),
  FOREIGN KEY ("Member_ID") REFERENCES "Member"("Member_ID"),
  FOREIGN KEY ("Book_ID") REFERENCES "Book"("Book_ID")
);
CREATE INDEX IF NOT EXISTS idx_reservation_status ON "Reservation"("Reservation_Status");
CREATE TABLE IF NOT EXISTS "Fine" (
  "Fine_ID" VARCHAR(20) PRIMARY KEY, "Member_ID" VARCHAR(12) NOT NULL, "Borrow_ID" VARCHAR(20),
  "Copy_ID" VARCHAR(15), "Fine_Type" VARCHAR(40) NOT NULL CHECK ("Fine_Type" IN ('Overdue','Damaged','Lost','Other')),
  "Amount" NUMERIC(8,2) NOT NULL CHECK ("Amount" > 0),
  "Payment_Status" VARCHAR(15) NOT NULL CHECK ("Payment_Status" IN ('Paid','Unpaid')),
  FOREIGN KEY ("Member_ID") REFERENCES "Member"("Member_ID"),
  FOREIGN KEY ("Borrow_ID") REFERENCES "Borrow"("Borrow_ID"),
  FOREIGN KEY ("Copy_ID") REFERENCES "BookCopy"("Copy_ID")
);
CREATE TABLE IF NOT EXISTS "Payment" (
  "Payment_ID" VARCHAR(20) PRIMARY KEY, "Member_ID" VARCHAR(12) NOT NULL,
  "Payment_Reason" VARCHAR(40) NOT NULL CHECK ("Payment_Reason" IN ('Membership Fee','Membership Renewal','Fine Payment','Other')),
  "Fine_ID" VARCHAR(20), "Amount" NUMERIC(10,2) NOT NULL, "Payment_Date" DATE NOT NULL,
  "Payment_Status" VARCHAR(15) NOT NULL CHECK ("Payment_Status" IN ('Completed','Pending','Failed')),
  FOREIGN KEY ("Member_ID") REFERENCES "Member"("Member_ID"),
  FOREIGN KEY ("Fine_ID") REFERENCES "Fine"("Fine_ID")
);
