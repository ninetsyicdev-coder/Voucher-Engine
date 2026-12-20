import { RedeemTerminal } from "@/components/redeem-terminal";

export const dynamic = "force-dynamic";

export default async function RedeemPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1>Test & Redeem Voucher</h1>
          <p>
            Validasi kode voucher unik dan uji transaksi pemotongan BBM secara langsung.
          </p>
        </div>
      </div>

      <RedeemTerminal initialCode={code ?? ""} />
    </div>
  );
}
