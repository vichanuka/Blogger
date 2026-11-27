'use client'
import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import SubsTableItem from '@/Components/AdminComponents/SubsTableItem'

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending', label: 'Pending' },
  { value: 'unsubscribed', label: 'Unsubscribed' },
]

const Page = () => {
  const [emails, setEmails] = useState([])
  const [counts, setCounts] = useState(null)
  const [search, setSearch] = useState('') // what's typed
  const [query, setQuery] = useState('') // what's searched (updated shortly after typing stops)
  const [status, setStatus] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const [loading, setLoading] = useState(true)

  // Search after the admin pauses typing, not on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let cancelled = false
    axios.get('/api/email', { params: { ...(query && { q: query }), ...(status && { status }) } })
      .then((response) => {
        if (cancelled) return
        setEmails(response.data.emails)
        setCounts(response.data.counts)
      })
      .catch((error) => {
        if (!cancelled) toast.error(error.response?.data?.message || 'Failed to load subscribers')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [query, status, reloadToken])

  const deleteEmail = async (mongoId) => {
    if (!window.confirm('Delete this subscriber? To stop emails but keep a record, ask them to unsubscribe instead.')) return
    try {
      const response = await axios.delete('/api/email', { params: { id: mongoId } })
      toast.success(response.data.message)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete subscription')
    } finally {
      setReloadToken((t) => t + 1)
    }
  }

  // The CSV export uses the same filters as the table.
  const exportParams = new URLSearchParams({ format: 'csv', ...(query && { q: query }), ...(status && { status }) })

  return (
    <div className='flex-1 pt-5 px-5 sm:pt-12 sm:pl-16'>
      <h1>Subscribers</h1>
      {counts && (
        <p className='text-sm text-gray-600 mt-1'>
          {counts.confirmed} confirmed · {counts.pending} waiting for confirmation · {counts.unsubscribed} unsubscribed
        </p>
      )}

      <div className='flex flex-wrap items-center gap-3 mt-4 max-w-[800px]'>
        <input
          type='search'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder='Search by email'
          aria-label='Search subscribers by email'
          className='border border-gray-400 px-3 py-2 text-sm flex-1 min-w-[200px]'
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label='Filter by status'
          className='border border-gray-400 px-3 py-2 text-sm bg-white'
        >
          {STATUS_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>
        {/* A plain link: the browser sends the admin cookie and downloads the file. */}
        <a
          href={`/api/email?${exportParams}`}
          className='border border-black px-3 py-2 text-sm font-medium bg-white hover:bg-gray-100'
        >
          Export CSV
        </a>
      </div>

      <div className='relative max-w-[800px] h-[70vh] overflow-x-auto mt-4 border border-gray-400 scrollbar-hide'>
        <table className='w-full text-sm text-gray-500'>
          <thead className='text-xs text-left text-gray-700 uppercase bg-gray-50'>
            <tr>
              <th scope='col' className='px-6 py-3'>Email</th>
              <th scope='col' className='px-6 py-3'>Status</th>
              <th scope='col' className='hidden sm:table-cell px-6 py-3'>Signed up</th>
              <th scope='col' className='px-6 py-3'><span className='sr-only'>Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {emails.map((item) => (
              <SubsTableItem key={item._id} mongoId={item._id} deleteEmail={deleteEmail} email={item.email} date={item.date} status={item.status} />
            ))}
          </tbody>
        </table>
        {!loading && emails.length === 0 && (
          <p className='text-center text-gray-500 py-10'>{query || status ? 'No subscribers match.' : 'No subscribers yet.'}</p>
        )}
      </div>
    </div>
  )
}

export default Page
