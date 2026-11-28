-- CreateTable
CREATE TABLE `UpstreamStore` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `adapterType` VARCHAR(191) NOT NULL,
    `baseUrl` VARCHAR(191) NOT NULL,
    `merchantId` VARCHAR(191) NOT NULL,
    `apiKey` VARCHAR(191) NOT NULL,
    `extraConfig` JSON NULL,
    `cachedBalance` DECIMAL(10, 2) NULL,
    `balanceUpdatedAt` DATETIME(3) NULL,
    `lowBalanceThreshold` DECIMAL(10, 2) NOT NULL DEFAULT 50,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `priority` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SkuSupplierMap` (
    `id` VARCHAR(191) NOT NULL,
    `skuId` VARCHAR(191) NOT NULL,
    `storeId` VARCHAR(191) NOT NULL,
    `remoteProductId` VARCHAR(191) NOT NULL,
    `remoteSkuId` VARCHAR(191) NULL,
    `maxUnitCost` DECIMAL(10, 2) NOT NULL,
    `fallbackCost` DECIMAL(10, 2) NULL,
    `cachedPrice` DECIMAL(10, 2) NULL,
    `cachedStock` INTEGER NULL,
    `quoteUpdatedAt` DATETIME(3) NULL,
    `preferLocalStock` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `SkuSupplierMap_skuId_status_idx`(`skuId`, `status`),
    UNIQUE INDEX `SkuSupplierMap_skuId_storeId_remoteProductId_key`(`skuId`, `storeId`, `remoteProductId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UpstreamOrderLog` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `storeId` VARCHAR(191) NOT NULL,
    `mappingId` VARCHAR(191) NULL,
    `remoteOrderNo` VARCHAR(191) NULL,
    `quantity` INTEGER NOT NULL,
    `unitCost` DECIMAL(10, 2) NOT NULL,
    `totalCost` DECIMAL(10, 2) NOT NULL,
    `saleAmount` DECIMAL(10, 2) NOT NULL,
    `profit` DECIMAL(10, 2) NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `errorMessage` TEXT NULL,
    `rawResponse` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `UpstreamOrderLog_orderId_idx`(`orderId`),
    INDEX `UpstreamOrderLog_storeId_createdAt_idx`(`storeId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SkuSupplierMap` ADD CONSTRAINT `SkuSupplierMap_skuId_fkey` FOREIGN KEY (`skuId`) REFERENCES `Sku`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SkuSupplierMap` ADD CONSTRAINT `SkuSupplierMap_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `UpstreamStore`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UpstreamOrderLog` ADD CONSTRAINT `UpstreamOrderLog_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UpstreamOrderLog` ADD CONSTRAINT `UpstreamOrderLog_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `UpstreamStore`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UpstreamOrderLog` ADD CONSTRAINT `UpstreamOrderLog_mappingId_fkey` FOREIGN KEY (`mappingId`) REFERENCES `SkuSupplierMap`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
