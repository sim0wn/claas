export function MagicLinkMail({ magicLink }: { magicLink: string }) {
  return (
    <div>
      <p>Click here to access your CLaaS account:</p>
      <p>
        <a href={magicLink}>{magicLink}</a>
      </p>
    </div>
  );
}
