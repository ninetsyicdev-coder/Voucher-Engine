import { groupFunds, listVouchers } from "@/lib/repo";
import { VouchersView } from "@/components/vouchers-view";

export const dynamic = "force-dynamic";

export default function VouchersPage() {
  const vouchers = listVouchers();
  const groups = groupFunds();

  return (
    <div className="content">
      <div className="page-head">
        <div>
          <h1>Program Voucher</h1>
          <p>Buat dan kelola program voucher BBM.</p>
        </div>
      </div>
      <VouchersView vouchers={vouchers} groups={groups} />
    </div>
  );
}
