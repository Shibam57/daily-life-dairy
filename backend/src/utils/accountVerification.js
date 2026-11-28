// A pending verification token is evidence that the email has not been verified.
// The earlier schema accidentally defaulted isVerified to true.
const accountVerified = user => user?.isVerified === true && user.verificationToken == null;
module.exports = {accountVerified};
