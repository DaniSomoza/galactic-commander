// Closed registration: only the emails of ALLOWED_EMAILS. Without the variable, everybody can register.
// The comparison is exact, so a person cannot have several accounts changing the capital letters.
function isEmailAllowed(email: string): boolean {
  const { ALLOWED_EMAILS } = process.env

  if (!ALLOWED_EMAILS) {
    return true
  }

  return ALLOWED_EMAILS.split(',')
    .map((allowedEmail) => allowedEmail.trim())
    .includes(email)
}

export default isEmailAllowed
