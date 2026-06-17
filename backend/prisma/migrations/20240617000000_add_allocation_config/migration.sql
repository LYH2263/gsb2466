-- CreateTable
CREATE TABLE "asset_allocation_configs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "cash_target" DECIMAL(5,2) NOT NULL,
    "invest_target" DECIMAL(5,2) NOT NULL,
    "bond_target" DECIMAL(5,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asset_allocation_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "asset_allocation_configs_user_id_key" ON "asset_allocation_configs"("user_id");

-- AddForeignKey
ALTER TABLE "asset_allocation_configs" ADD CONSTRAINT "asset_allocation_configs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
