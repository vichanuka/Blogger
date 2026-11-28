import { assets } from '@/Assets/assets'
import Image from 'next/image'
import Link from 'next/link'
import { SITE_DESCRIPTION, SITE_NAME, SOCIAL_LINKS } from '@/lib/site'
import { BLOG_CATEGORIES, categorySlug } from '@/lib/categories'
import { FacebookIcon, GitHubIcon, LinkedInIcon, XIcon } from './SocialIcons'

const PROFILES = [
  { key: 'x', name: 'X', Icon: XIcon },
  { key: 'facebook', name: 'Facebook', Icon: FacebookIcon },
  { key: 'linkedin', name: 'LinkedIn', Icon: LinkedInIcon },
  { key: 'github', name: 'GitHub', Icon: GitHubIcon },
]

const linkClass = 'text-sm text-paper/80 hover:text-accent'

const Footer = () => {
  // Only profiles with a URL set in lib/site.js are shown.
  const profiles = PROFILES.filter(({ key }) => SOCIAL_LINKS[key])

  return (
    <footer className='mt-auto bg-ink text-paper px-5 pt-12 pb-6'>
      <div className='max-w-6xl mx-auto grid gap-10 sm:grid-cols-[2fr_1fr_1fr]'>
        <div>
          <Link href='/'>
            <Image src={assets.logo_light} alt={`${SITE_NAME} home`} width={150} />
          </Link>
          <p className='mt-4 max-w-[360px] text-sm text-paper/70'>{SITE_DESCRIPTION}</p>
          <Link
            href='/#subscribe'
            className='inline-block mt-5 border border-paper rounded-full px-5 py-2 text-sm font-semibold hover:bg-accent hover:text-ink hover:border-accent transition-colors'
          >
            Subscribe to the newsletter
          </Link>
        </div>

        <nav aria-label='Categories'>
          <h2 className='text-xs font-bold uppercase tracking-widest text-accent mb-4'>Topics</h2>
          <ul className='space-y-2'>
            {BLOG_CATEGORIES.map((category) => (
              <li key={category}>
                <Link href={`/category/${categorySlug(category)}`} className={linkClass}>{category}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label='More'>
          <h2 className='text-xs font-bold uppercase tracking-widest text-accent mb-4'>More</h2>
          <ul className='space-y-2'>
            <li><Link href='/search' className={linkClass}>Search</Link></li>
            <li><a href='/feed.xml' className={linkClass}>RSS feed</a></li>
          </ul>
        </nav>
      </div>

      <div className='max-w-6xl mx-auto mt-10 pt-6 border-t border-paper/20 flex flex-col sm:flex-row items-center justify-between gap-4'>
        <p className='text-xs text-paper/60'>© {new Date().getFullYear()} {SITE_NAME}. All rights reserved.</p>
        {profiles.length > 0 && (
          <div className='flex gap-4'>
            {profiles.map(({ key, name, Icon }) => (
              <a
                key={key}
                href={SOCIAL_LINKS[key]}
                target='_blank'
                rel='noopener noreferrer'
                aria-label={`${SITE_NAME} on ${name}`}
                className='hover:text-accent'
              >
                <Icon size={20} />
              </a>
            ))}
          </div>
        )}
      </div>
    </footer>
  )
}

export default Footer
