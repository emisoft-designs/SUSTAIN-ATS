import { redirect } from 'next/navigation'

/**
 * The Applications page has been merged into Job Posts.
 * Every job post surfaces its applications via the job details panel.
 * Pipeline analytics live on the Analytics page.
 */
export default function ApplicationsRedirect() {
  redirect('../jobs')
}
