const report = new URLSearchParams({
  subject: 'Journal beta · Web',
  body: 'Browser and version (optional):\nSteps to reproduce:\nWhat happened:\n\nPlease leave out writing, passwords and invitation codes.',
})
  .toString()
  .replace(/[+]/g, '%20');

const JournalHelp = () => (
  <div className="my-3 space-y-2 text-sm leading-relaxed">
    <details>
      <summary className="cursor-pointer underline">How Journal uses your writing</summary>
      <p>
        Drafts save on this device and sync to your account automatically when online. Someone using
        the same browser profile may be able to read local copies. Use a private device.
      </p>
      <p>
        Submit sends your writing and relevant conversation to AI services for feedback. Voice
        services can read text for narration and automatically prepare tutor questions. Journal
        records activity such as submissions and practice.
      </p>
      <p>
        Other learners can’t browse your entries. The people running Journal and the services
        processing your writing may have access. Avoid sensitive details.
      </p>
      <p>
        Deleting an entry removes the online conversation and practice. Offline copies and backups
        may remain. Beta storage isn’t guaranteed. Keep a copy by selecting and copying your Draft
        and Final separately.
      </p>
      <p>
        For help retrieving all your entries, email{' '}
        <a className="underline" href="mailto:support@convo-lab.com">
          support@convo-lab.com
        </a>{' '}
        from your account address.
      </p>
    </details>
    <a className="underline" href={`mailto:support@convo-lab.com?${report}`}>
      Report a problem
    </a>
  </div>
);
export default JournalHelp;
