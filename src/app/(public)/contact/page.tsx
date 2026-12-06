import InfoPage from '@/components/info-page'
export default function Page() {
  return <InfoPage params={Promise.resolve({ info: 'contact' })} />
}
