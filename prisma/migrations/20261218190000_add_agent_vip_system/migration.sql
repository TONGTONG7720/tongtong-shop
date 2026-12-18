-- AlterTable: User roles, hierarchy, VIP level, sales volume, and agent config
ALTER TABLE `User`
    MODIFY COLUMN `role` ENUM('USER', 'AGENT', 'SUPER_AGENT', 'STAFF', 'ADMIN') NOT NULL DEFAULT 'USER',
    ADD COLUMN `parentAgentId` VARCHAR(191) NULL,
    ADD COLUMN `vipLevel` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `totalSalesVolume` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN `agentConfig` JSON NULL;

-- CreateIndex
CREATE INDEX `User_parentAgentId_idx` ON `User`(`parentAgentId`);

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_parentAgentId_fkey` FOREIGN KEY (`parentAgentId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable: AgentSkuPrice
CREATE TABLE `AgentSkuPrice` (
    `id` VARCHAR(191) NOT NULL,
    `agentKey` VARCHAR(191) NOT NULL,
    `agentId` VARCHAR(191) NULL,
    `skuId` VARCHAR(191) NOT NULL,
    `floorPrice` DECIMAL(10, 2) NULL,
    `subAgentPrice` DECIMAL(10, 2) NULL,
    `retailPrice` DECIMAL(10, 2) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AgentSkuPrice_agentId_idx`(`agentId`),
    INDEX `AgentSkuPrice_skuId_idx`(`skuId`),
    UNIQUE INDEX `AgentSkuPrice_agentKey_skuId_key`(`agentKey`, `skuId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `AgentSkuPrice` ADD CONSTRAINT `AgentSkuPrice_agentId_fkey` FOREIGN KEY (`agentId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AgentSkuPrice` ADD CONSTRAINT `AgentSkuPrice_skuId_fkey` FOREIGN KEY (`skuId`) REFERENCES `Sku`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable: Order super-agent tracking and pricing breakdown snapshot
ALTER TABLE `Order`
    ADD COLUMN `superAgentId` VARCHAR(191) NULL,
    ADD COLUMN `orderPricingMode` VARCHAR(191) NOT NULL DEFAULT 'RETAIL',
    ADD COLUMN `pricingBreakdown` JSON NULL;

-- CreateIndex
CREATE INDEX `Order_superAgentId_idx` ON `Order`(`superAgentId`);

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_superAgentId_fkey` FOREIGN KEY (`superAgentId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable & Index swap on Commission:
-- IMPORTANT: Create composite unique index (orderId, agentId) FIRST so Commission_orderId_fkey retains a leftmost-prefix index before dropping Commission_orderId_key.
CREATE UNIQUE INDEX `Commission_orderId_agentId_key` ON `Commission`(`orderId`, `agentId`);
DROP INDEX `Commission_orderId_key` ON `Commission`;
ALTER TABLE `Commission`
    ADD COLUMN `tier` VARCHAR(191) NOT NULL DEFAULT 'DIRECT',
    ADD COLUMN `note` VARCHAR(191) NULL;
