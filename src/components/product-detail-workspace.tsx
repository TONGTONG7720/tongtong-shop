"use client";

import * as React from "react";
import { ProductDetailShowcase } from "@/components/product-detail-showcase";
import { ProductCheckout, type CheckoutSku } from "@/components/product-checkout";
import type { ProductFormField } from "@/server/orders";

export function ProductDetailWorkspace({
  locale,
  product,
  categoryName,
  deliveryLabel,
  skus,
  isLoggedIn,
  alipayEnabled,
  wxpayEnabled,
  usdtTrc20Enabled,
  usdtBep20Enabled,
  usdtRate,
  mockPayAvailable,
  renewSeatId,
  isWholesaleMode = false,
}: {
  locale: string;
  product: {
    id: string;
    name: string;
    nameEn: string;
    brand: string;
    description: string;
    descriptionEn: string;
    tutorial: string | null;
    deliveryType: "CARD" | "MANUAL" | "SHARED" | "NEWAPI";
    requireLogin: boolean;
    formFields: ProductFormField[];
  };
  categoryName: string;
  deliveryLabel: string;
  skus: CheckoutSku[];
  isLoggedIn: boolean;
  alipayEnabled: boolean;
  wxpayEnabled: boolean;
  usdtTrc20Enabled: boolean;
  usdtBep20Enabled: boolean;
  usdtRate: number;
  mockPayAvailable: boolean;
  renewSeatId?: string | null;
  isWholesaleMode?: boolean;
}) {
  const [selectedSkuId, setSelectedSkuId] = React.useState(
    () => skus.find((s) => s.stockCount === null || s.stockCount > 0)?.id ?? skus[0]?.id ?? ""
  );

  React.useEffect(() => {
    if (!skus.some((s) => s.id === selectedSkuId) && skus[0]?.id) {
      setSelectedSkuId(skus[0].id);
    }
  }, [selectedSkuId, skus]);

  return (
    <div className="grid gap-7 lg:grid-cols-12 items-start">
      <div className="min-w-0 lg:col-span-6">
        <ProductDetailShowcase
          locale={locale}
          product={{
            name: product.name,
            nameEn: product.nameEn,
            brand: product.brand,
            description: product.description,
            descriptionEn: product.descriptionEn,
            tutorial: product.tutorial,
            deliveryType: product.deliveryType,
          }}
          categoryName={categoryName}
          deliveryLabel={deliveryLabel}
          skus={skus.map((s) => ({
            id: s.id,
            name: s.name,
            nameEn: s.nameEn,
            price: s.price,
            stockCount: s.stockCount,
          }))}
          selectedSkuId={selectedSkuId}
          onSelectSku={setSelectedSkuId}
        />
      </div>

      <div className="min-w-0 lg:col-span-6 lg:sticky lg:top-24">
        <ProductCheckout
          product={{
            id: product.id,
            name: product.name,
            nameEn: product.nameEn,
            deliveryType: product.deliveryType,
            requireLogin: product.requireLogin,
            formFields: product.formFields,
          }}
          skus={skus}
          selectedSkuId={selectedSkuId}
          onSelectSku={setSelectedSkuId}
          isLoggedIn={isLoggedIn}
          alipayEnabled={alipayEnabled}
          wxpayEnabled={wxpayEnabled}
          usdtTrc20Enabled={usdtTrc20Enabled}
          usdtBep20Enabled={usdtBep20Enabled}
          usdtRate={usdtRate}
          mockPayAvailable={mockPayAvailable}
          renewSeatId={renewSeatId}
          isWholesaleMode={isWholesaleMode}
        />
      </div>
    </div>
  );
}
