import { Router } from 'express';
const router = Router();
// All sign-in and registration is handled by Clerk.
router.all(['/login', '/register'], (req, res) => {
  res.status(410).json({ message: 'Password login is disabled. Use Clerk sign-in.' });
});
export default router;
