import { useState, useEffect } from 'react'
import axios from 'axios'
import { CheckCircle, Clock, XCircle, CreditCard, Calendar } from 'lucide-react'

const PaymentHistory = () => {
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchPayments()
  }, [])

  const fetchPayments = async () => {
    try {
      const response = await axios.get('/api/bills/payment-history')
      setPayments(response.data.data || [])
    } catch (error) {
      console.error('Error fetching payments:', error)
    } finally {
      setLoading(false)
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return 'text-green-600 bg-green-100'
      case 'pending':
        return 'text-yellow-600 bg-yellow-100'
      case 'failed':
        return 'text-red-600 bg-red-100'
      case 'refunded':
        return 'text-blue-600 bg-blue-100'
      default:
        return 'text-gray-600 bg-gray-100'
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4" />
      case 'pending':
        return <Clock className="h-4 w-4" />
      case 'failed':
        return <XCircle className="h-4 w-4" />
      case 'refunded':
        return <CreditCard className="h-4 w-4" />
      default:
        return <Clock className="h-4 w-4" />
    }
  }

  const getPaymentMethodIcon = (method) => {
    return <CreditCard className="h-4 w-4" />
  }

  const totalPaid = payments
    .filter(p => p.status === 'completed')
    .reduce((sum, p) => sum + p.amount, 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Payment History</h1>
      </div>

      {/* Summary Card */}
      <div className="card">
        <div className="flex items-center">
          <div className="p-2 bg-green-100 rounded-lg">
            <CheckCircle className="h-6 w-6 text-green-600" />
          </div>
          <div className="ml-4">
            <p className="text-sm font-medium text-gray-600">Total Amount Paid</p>
            <p className="text-2xl font-bold text-gray-900">${totalPaid.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {payments.length > 0 ? (
        <div className="space-y-4">
          {payments.map((payment) => (
            <div key={payment._id} className="card">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className={`p-2 rounded-full ${getStatusColor(payment.status)}`}>
                      {getStatusIcon(payment.status)}
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        Payment #{payment.receipt.receiptNumber}
                      </h3>
                      <p className="text-sm text-gray-600">
                        Transaction: {payment.transactionId}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    <div>
                      <p className="text-sm text-gray-600">Amount</p>
                      <p className="font-medium text-gray-900">${payment.amount.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Payment Method</p>
                      <div className="flex items-center space-x-2">
                        {getPaymentMethodIcon(payment.method)}
                        <span className="font-medium text-gray-900 capitalize">
                          {payment.method}
                        </span>
                      </div>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Date</p>
                      <p className="font-medium text-gray-900">
                        {new Date(payment.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {payment.billId && (
                    <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-800">
                        <span className="font-medium">Bill:</span> #{payment.billId.billNumber}
                      </p>
                      <p className="text-sm text-gray-800">
                        <span className="font-medium">Description:</span> {payment.billId.description}
                      </p>
                    </div>
                  )}

                  {payment.paymentDetails && (
                    <div className="mb-4">
                      <p className="text-sm font-medium text-gray-900 mb-2">Payment Details:</p>
                      <div className="grid grid-cols-2 gap-4 text-sm text-gray-600">
                        {payment.paymentDetails.cardLast4 && (
                          <div>
                            <span className="font-medium">Card:</span> ****{payment.paymentDetails.cardLast4}
                          </div>
                        )}
                        {payment.paymentDetails.cardBrand && (
                          <div>
                            <span className="font-medium">Brand:</span> {payment.paymentDetails.cardBrand}
                          </div>
                        )}
                        {payment.paymentDetails.bankName && (
                          <div>
                            <span className="font-medium">Bank:</span> {payment.paymentDetails.bankName}
                          </div>
                        )}
                        {payment.paymentDetails.accountLast4 && (
                          <div>
                            <span className="font-medium">Account:</span> ****{payment.paymentDetails.accountLast4}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {payment.notes && (
                    <div className="mb-4">
                      <p className="text-sm text-gray-600">
                        <span className="font-medium">Notes:</span> {payment.notes}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(payment.status)}`}>
                        {payment.status}
                      </span>
                      {payment.processedAt && (
                        <span className="text-sm text-gray-600">
                          Processed: {new Date(payment.processedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    {payment.status === 'completed' && (
                      <button className="btn-secondary text-sm">
                        Download Receipt
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card text-center py-12">
          <CreditCard className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No payments found</h3>
          <p className="mt-1 text-sm text-gray-500">
            You haven't made any payments yet.
          </p>
        </div>
      )}
    </div>
  )
}

export default PaymentHistory
