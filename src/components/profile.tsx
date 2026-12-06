import Image from 'next/image'
import { CircleUserRound } from 'lucide-react'
import { saveAvatar, saveProfile } from '@/actions/profile'
import { signOut } from '@/actions/auth'
import { publicConfig } from '@/lib/config'
import { requireRole } from '@/lib/auth'
import { Button, ButtonLink, Input, PageHeading, Textarea } from './ui'

export async function ProfilePanel({ area }: { area: 'student' | 'instructor' }) {
  const { profile,email } = await requireRole(area)
  const avatar = profile.avatar_path ? publicConfig()?.url + '/storage/v1/object/public/avatars/' + profile.avatar_path : null
  return <><PageHeading title="Profile" subtitle="Update your name, bio, and avatar." /><div className="grid-2">
    <form className="panel stack" action={saveProfile}><input type="hidden" name="area" value={area} />
      <Input label="Full name" name="full_name" defaultValue={profile.full_name} required maxLength={120} />
      <Input label="Email address" readOnly value={email} />
      <Textarea label="Bio" name="bio" defaultValue={profile.bio} maxLength={2000} />
      <div><Button>Save profile</Button></div>
    </form>
    <form className="panel stack" action={saveAvatar}><input type="hidden" name="area" value={area} /><h2>Avatar</h2>
      {avatar ? <Image src={avatar} alt="Current avatar" width={76} height={76} unoptimized className="rounded-full" /> : <span className="soft-icon"><CircleUserRound size={25} /></span>}
      <Input label="New avatar" type="file" name="avatar" accept="image/jpeg,image/png,image/webp" required />
      <div><Button className="secondary">Upload avatar</Button></div>
    </form>
  </div></>
}

export function SettingsPanel({ admin = false }: { admin?: boolean }) {
  return <><PageHeading title="Settings" subtitle={admin ? 'Manage your administrator session.' : 'Manage your password and current session.'} />
    <section className="panel stack max-w-2xl"><h2>Account security</h2><div className="inline">
      <ButtonLink className="secondary" href="/forgot-password">Change password</ButtonLink>
      <form action={signOut}><Button className="secondary">Sign out</Button></form>
    </div></section>
  </>
}
