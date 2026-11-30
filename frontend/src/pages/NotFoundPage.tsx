import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'

export function NotFoundPage() {
  return (
    <div className="mx-auto mt-16 max-w-md text-center">
      <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-fixed text-primary">
        <Icon name="explore_off" size={26} />
      </span>
      <h1 className="text-headline-lg text-on-surface">Page not found</h1>
      <p className="mt-2 text-body-md text-on-surface-variant">The page you are looking for does not exist or has moved.</p>
      <Link to="/">
        <Button className="mt-6" icon="dashboard">
          Back to dashboard
        </Button>
      </Link>
    </div>
  )
}
