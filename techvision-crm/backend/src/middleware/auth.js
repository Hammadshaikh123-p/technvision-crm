
import { verifyToken, createClerkClient } from '@clerk/backend';
import User from '../models/User.js';

const clerk = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY
});

// Allowed frontend origins for Clerk tokens
const authorizedParties = [
  'https://technvision-crm.vercel.app',
  'http://localhost:5173',
  'https://technvision-crm-git-clerk-cf5873-hammadjameel121-7339s-projects.vercel.app',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map(url => url.trim())
    .filter(Boolean)
];

export async function requireAuth(req, res, next) {
  const token = req.headers.authorization
    ?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    return res.status(401).json({
      message: 'Login required'
    });
  }

  let payload;

  try {
    payload = await verifyToken(token, {
      secretKey: process.env.CLERK_SECRET_KEY,
      authorizedParties
    });
  } catch (error) {
    console.error(
      'Clerk token verification failed:',
      error.message
    );

    return res.status(401).json({
      message: 'Invalid Clerk token'
    });
  }

  try {
    let user = await User.findOne({
      clerkUserId: payload.sub
    });

    if (!user) {
      // Only a server-issued Clerk invitation can
      // link a previously unlinked CRM user.
      const clerkUser = await clerk.users.getUser(payload.sub);

      const crmUserId = clerkUser.publicMetadata?.crmUserId;
      const crmOrganizationId =
        clerkUser.publicMetadata?.crmOrganizationId;

      if (!crmUserId || !crmOrganizationId) {
        return res.status(403).json({
          message:
            'CRM account is not linked. Ask your administrator for an invitation.'
        });
      }

      const verifiedEmails = (
        clerkUser.emailAddresses || []
      )
        .filter(
          address =>
            address.verification?.status === 'verified'
        )
        .map(
          address => address.emailAddress.toLowerCase()
        );

      const pending = await User.findOne({
        _id: crmUserId,
        organizationId: crmOrganizationId,
        $or: [
          { clerkUserId: { $exists: false } },
          { clerkUserId: null },
          { clerkUserId: '' }
        ]
      });

      if (
        !pending ||
        !verifiedEmails.includes(
          pending.email.toLowerCase()
        )
      ) {
        return res.status(403).json({
          message:
            'Invitation does not match this CRM account.'
        });
      }

      user = await User.findOneAndUpdate(
        {
          _id: pending._id,
          organizationId: pending.organizationId,
          $or: [
            { clerkUserId: { $exists: false } },
            { clerkUserId: null },
            { clerkUserId: '' }
          ]
        },
        {
          $set: {
            clerkUserId: payload.sub
          }
        },
        {
          new: true
        }
      );

      if (!user) {
        return res.status(403).json({
          message: 'CRM account has already been linked.'
        });
      }
    }

    req.auth = {
      userId: String(user._id),
      organizationId: String(user.organizationId),
      role: user.role
    };

    return next();

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'Clerk account already linked.'
      });
    }

    console.error(
      'CRM account linking failed:',
      error
    );

    return res.status(503).json({
      message: 'Could not verify CRM account.'
    });
  }
}
