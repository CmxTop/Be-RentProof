import { RentPayment } from '../lib/api';

export function PaymentsTable({ payments }: { payments: RentPayment[] }) {
  if (payments.length === 0) {
    return <p>No on-chain payments indexed yet.</p>;
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Amount</th>
          <th>Asset</th>
          <th>Status</th>
          <th>Transaction</th>
        </tr>
      </thead>
      <tbody>
        {payments.map((payment) => (
          <tr key={payment.transaction_hash}>
            <td>{payment.paid_at}</td>
            <td>{payment.amount}</td>
            <td>{payment.asset}</td>
            <td>{payment.status}</td>
            <td>
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${payment.transaction_hash}`}
                target="_blank"
                rel="noreferrer"
              >
                View
              </a>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
