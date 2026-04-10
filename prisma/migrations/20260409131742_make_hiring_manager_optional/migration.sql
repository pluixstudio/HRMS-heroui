-- DropForeignKey
ALTER TABLE "job_postings" DROP CONSTRAINT "job_postings_hiringManagerId_fkey";

-- AlterTable
ALTER TABLE "job_postings" ALTER COLUMN "hiringManagerId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "job_postings" ADD CONSTRAINT "job_postings_hiringManagerId_fkey" FOREIGN KEY ("hiringManagerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
