export function InviteMail({
  magicLink,
  organization,
}: {
  magicLink: string;
  organization?: string;
}) {
  return (
    <div>
      <p>You&apos;ve been invited to {organization}</p>
      <p>Click here to access your CLaaS account:</p>
      <p>
        <a href="{magiClink}">{magicLink}</a>
      </p>
    </div>
  );
}
