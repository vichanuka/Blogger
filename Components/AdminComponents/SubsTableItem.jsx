import React from 'react'

const STATUS_STYLES = {
    confirmed: { label: 'Confirmed', className: 'bg-green-50 text-green-700 border-green-700' },
    pending: { label: 'Pending', className: 'bg-yellow-50 text-yellow-800 border-yellow-700' },
    unsubscribed: { label: 'Unsubscribed', className: 'bg-gray-100 text-gray-600 border-gray-500' },
}

const SubsTableItem = ({ email, date, status, mongoId, deleteEmail }) => {
    const badge = STATUS_STYLES[status] ?? STATUS_STYLES.pending
    return (
        <tr className='border-b bg-white text-left'>
            <th scope='row' className='px-6 py-4 font-medium text-gray-900 whitespace-nowrap'>
                {email ? email : "No email"}
            </th>
            <td className='px-6 py-4'>
                <span className={`inline-block px-2 py-0.5 text-xs font-semibold border ${badge.className}`}>{badge.label}</span>
            </td>
            <td className='hidden sm:table-cell px-6 py-4 whitespace-nowrap'>
                {new Date(date).toDateString()}
            </td>
            <td className='px-6 py-4'>
                <button type='button' onClick={() => deleteEmail(mongoId)} aria-label={`Delete ${email}`} className='px-2 cursor-pointer hover:text-red-600'>
                    X
                </button>
            </td>
        </tr>
    )
}

export default SubsTableItem
