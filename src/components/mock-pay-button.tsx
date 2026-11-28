"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export function MockPayButton({ orderNo }: { orderNo: string }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");

  async function handleConfirmPay() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/pay/mock/${orderNo}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "模拟支付失败");
        return;
      }
      router.push(`/orders/${orderNo}`);
      router.refresh();
    } catch {
      setError("网络错误");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-xs text-red-400">{error}</p>}
      <Button
        size="lg"
        variant="secondary"
        className="w-full"
        onClick={handleConfirmPay}
        disabled={loading}
      >
        <CheckCircle2 className="h-5 w-5" />
        {loading ? "处理中..." : "确认模拟支付成功"}
      </Button>
    </div>
  );
}
