import { assets } from '@/Assets/assets'
import Image from 'next/image'
import Link from 'next/link'
import { SITE_NAME, SOCIAL_LINKS } from '@/lib/site'
import { FacebookIcon, GitHubIcon, LinkedInIcon, XIcon } from './SocialIcons'

const PROFILES = [
  { key: 'x', name: 'X', Icon: XIcon },
  { key: 'facebook', name: 'Facebook', Icon: FacebookIcon },
  { key: 'linkedin', name: 'LinkedIn', Icon: LinkedInIcon },
  { key: 'github', name: 'GitHub', Icon: GitHubIcon },
]

const Footer = () => {
  // Only profiles with a URL set in lib/site.js are shown.
  const profiles = PROFILES.filter(({ key }) => SOCIAL_LINKS[key])

  return (
    <footer className='flex justify-around flex-col gap-4 sm:gap-0 sm:flex-row bg-black py-5 items-center'>
      <Link href='/'>
        <Image src={assets.logo_light} alt={`${SITE_NAME} home`} width={120} />
      </Link>
      <p className='text-sm text-white'>© {new Date().getFullYear()} {SITE_NAME}. All rights reserved.</p>
      {profiles.length > 0 && (
        <div className='flex gap-4 text-white'>
          {profiles.map(({ key, name, Icon }) => (
            <a
              key={key}
              href={SOCIAL_LINKS[key]}
              target='_blank'
              rel='noopener noreferrer'
              aria-label={`${SITE_NAME} on ${name}`}
              className='hover:text-gray-300'
            >
              <Icon size={22} />
            </a>
          ))}
        </div>
      )}
    </footer>
  )
}

export default Footer
