<h2>Confirm your email address</h2>
<p>Follow the link below to confirm this email address and finish creating your Medroute account.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/account">Confirm email address</a></p>
<p>If you did not create an account, you can ignore this message.</p>




<h2>Reset your password</h2>
<p>Follow the link below to choose a new password for your Medroute account.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password">Reset password</a></p>
<p>If you did not ask for this, you can ignore this message. Your password will not change.</p>