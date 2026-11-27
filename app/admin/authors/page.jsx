'use client'
import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import axios from 'axios'
import { toast } from 'react-toastify'

const EMPTY_FORM = { name: '', bio: '' }

/**
 * Add / edit form. `author` is the author being edited, or null to add a new one.
 * The parent gives it a key per author, so it starts fresh when switching.
 */
const AuthorForm = ({ author, onSaved, onCancel }) => {
  const [form, setForm] = useState(author ? { name: author.name, bio: author.bio } : EMPTY_FORM)
  const [photo, setPhoto] = useState(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fileKey, setFileKey] = useState(0)

  const previewUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo])
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])
  const shownPhoto = previewUrl || (!removePhoto && author?.avatar) || '/author_img.png'

  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    const formData = new FormData()
    formData.append('name', form.name)
    formData.append('bio', form.bio)
    if (photo) formData.append('avatar', photo)
    else if (removePhoto) formData.append('remove_avatar', '1')

    setSaving(true)
    try {
      const response = author
        ? await axios.put('/api/authors', formData, { params: { id: author._id } })
        : await axios.post('/api/authors', formData)
      toast.success(response.data.message)
      if (!author) {
        setForm(EMPTY_FORM)
        setPhoto(null)
        setFileKey((k) => k + 1)
      }
      onSaved()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save the author')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className='border border-black bg-white p-5 max-w-[800px] shadow-[-5px_5px_0px_#000000]'>
      <h2 className='font-semibold mb-4'>{author ? `Edit ${author.name}` : 'Add an author'}</h2>
      <div className='flex flex-wrap gap-6'>
        <div className='flex flex-col items-center gap-2'>
          <Image src={shownPhoto} alt='' width={80} height={80} unoptimized={Boolean(previewUrl)} className='w-20 h-20 rounded-full object-cover border border-black' />
          <label className='text-xs underline cursor-pointer'>
            {author ? 'Change photo' : 'Add photo'}
            <input
              key={fileKey}
              type='file'
              accept='image/jpeg,image/png,image/webp,image/gif'
              className='sr-only'
              onChange={(e) => { setPhoto(e.target.files[0] ?? null); setRemovePhoto(false) }}
            />
          </label>
          {author && author.avatar !== '/author_img.png' && !photo && (
            <label className='text-xs flex items-center gap-1'>
              <input type='checkbox' checked={removePhoto} onChange={(e) => setRemovePhoto(e.target.checked)} />
              Remove photo
            </label>
          )}
        </div>
        <div className='flex-1 min-w-[240px] space-y-3'>
          <label className='block text-sm'>
            Name
            <input
              type='text'
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              maxLength={60}
              required
              className='block border w-full mt-1 px-3 py-2'
            />
          </label>
          <label className='block text-sm'>
            Bio <span className='text-gray-500'>(optional, shown on posts and the author page)</span>
            <textarea
              value={form.bio}
              onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
              maxLength={500}
              rows={3}
              className='block border w-full mt-1 px-3 py-2'
            />
          </label>
          <div className='flex gap-3'>
            <button type='submit' disabled={saving} className='px-4 py-2 bg-black text-white disabled:opacity-60 disabled:cursor-wait cursor-pointer'>
              {saving ? 'Saving…' : author ? 'Save changes' : 'Add author'}
            </button>
            {author && (
              <button type='button' onClick={onCancel} className='px-4 py-2 border border-black bg-white cursor-pointer'>Cancel</button>
            )}
          </div>
          {author && <p className='text-xs text-gray-500'>Changes to the name or photo also update all of their posts.</p>}
        </div>
      </div>
    </form>
  )
}

const Page = () => {
  const [authors, setAuthors] = useState(null)
  const [editing, setEditing] = useState(null) // author being edited
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    axios.get('/api/authors')
      .then((response) => { if (!cancelled) setAuthors(response.data.authors) })
      .catch((error) => { if (!cancelled) toast.error(error.response?.data?.message || 'Failed to load authors') })
    return () => { cancelled = true }
  }, [reloadToken])

  const reload = () => setReloadToken((t) => t + 1)

  const deleteAuthor = async (author) => {
    if (!window.confirm(`Delete ${author.name}?`)) return
    try {
      const response = await axios.delete('/api/authors', { params: { id: author._id } })
      toast.success(response.data.message)
      if (editing?._id === author._id) setEditing(null)
      reload()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete the author')
    }
  }

  return (
    <div className='flex-1 pt-5 px-5 sm:pt-12 sm:pl-16 pb-12'>
      <h1 className='text-2xl font-semibold mb-6'>Authors</h1>

      <AuthorForm
        key={editing?._id ?? 'new'}
        author={editing}
        onSaved={() => { setEditing(null); reload() }}
        onCancel={() => setEditing(null)}
      />

      <div className='max-w-[800px] mt-8 border border-gray-400 overflow-x-auto'>
        <table className='w-full text-sm text-gray-600'>
          <thead className='text-xs text-left text-gray-700 uppercase bg-gray-50'>
            <tr>
              <th scope='col' className='px-6 py-3'>Author</th>
              <th scope='col' className='px-6 py-3'>Posts</th>
              <th scope='col' className='px-6 py-3'><span className='sr-only'>Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {(authors ?? []).map((author) => (
              <tr key={author._id} className='border-b bg-white'>
                <th scope='row' className='px-6 py-4 font-medium text-gray-900'>
                  <div className='flex items-center gap-3'>
                    <Image src={author.avatar} alt='' width={40} height={40} className='w-10 h-10 rounded-full object-cover' />
                    <div>
                      <Link href={`/author/${author.slug}`} target='_blank' className='hover:underline'>{author.name}</Link>
                      {author.bio && <p className='text-xs font-normal text-gray-500 line-clamp-1'>{author.bio}</p>}
                    </div>
                  </div>
                </th>
                <td className='px-6 py-4 whitespace-nowrap'>
                  {author.posts.total === 0 ? 'None' : (
                    <Link href={`/admin/blogList?author=${author._id}`} className='underline'>
                      {author.posts.published} published
                      {author.posts.scheduled > 0 && `, ${author.posts.scheduled} scheduled`}
                      {author.posts.draft > 0 && `, ${author.posts.draft} draft${author.posts.draft > 1 ? 's' : ''}`}
                    </Link>
                  )}
                </td>
                <td className='px-6 py-4'>
                  <div className='flex items-center gap-3'>
                    <button type='button' onClick={() => setEditing(author)} className='px-2 py-1 border border-black text-xs font-medium text-black bg-white hover:bg-gray-100 cursor-pointer'>
                      Edit
                    </button>
                    {/* Authors with posts can't be deleted: the posts would lose their byline. */}
                    <button
                      type='button'
                      onClick={() => deleteAuthor(author)}
                      disabled={author.posts.total > 0}
                      title={author.posts.total > 0 ? 'Give their posts another author first' : undefined}
                      aria-label={`Delete ${author.name}`}
                      className='px-2 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed'
                    >
                      X
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {authors && authors.length === 0 && <p className='text-center text-gray-500 py-10'>No authors yet. Add the first one above.</p>}
      </div>
    </div>
  )
}

export default Page
