import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateJobs1760500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "jobs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "type" character varying(40) NOT NULL,
        "payload" jsonb NOT NULL,
        "status" character varying(10) NOT NULL DEFAULT 'PENDING',
        "attempts" integer NOT NULL DEFAULT '0',
        "run_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "locked_until" TIMESTAMP WITH TIME ZONE,
        "last_error" text,
        "dedupe_key" character varying,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "finished_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "UQ_jobs_dedupe_key" UNIQUE ("dedupe_key"),
        CONSTRAINT "PK_jobs" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query('CREATE INDEX "IDX_jobs_status_run_at" ON "jobs" ("status", "run_at")');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "jobs"');
  }
}
