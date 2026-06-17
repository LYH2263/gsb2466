-- CreateTable
CREATE TABLE "allocation_configs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "cash_target" DECIMAL(5,1) NOT NULL,
    "long_term_invest_target" DECIMAL(5,1) NOT NULL,
    "stable_bond_target" DECIMAL(5,1) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "allocation_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "allocation_configs_user_id_key" ON "allocation_configs"("user_id");

-- AddForeignKey
ALTER TABLE "allocation_configs" ADD CONSTRAINT "allocation_configs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
