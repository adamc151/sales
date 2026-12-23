import { createRemoteJWKSet, jwtVerify } from "jose";

const FIREBASE_KEYS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

export const createTokenVerifier = (
  projectId,
  keys = createRemoteJWKSet(new URL(FIREBASE_KEYS_URL))
) => {
  if (!projectId) {
    throw new Error("A Firebase project ID is required");
  }

  return async (idToken) => {
    const { payload } = await jwtVerify(idToken, keys, {
      algorithms: ["RS256"],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
      requiredClaims: ["sub", "exp", "iat"],
    });
    return payload;
  };
};

// The client refreshes its token and retries when it receives this exact message.
const NOT_AUTHORIZED = { error: "Not Authorized" };

export const authenticate = ({ models, verifyToken }) => async (req, res, next) => {
  const idToken = req.header("X-Firebase-ID-Token");
  if (!idToken) {
    return res.status(401).json({ error: "ID token not specified" });
  }

  let email;
  try {
    ({ email } = await verifyToken(idToken));
  } catch (err) {
    console.warn("Token rejected:", err.code || err.message);
    return res.status(401).json(NOT_AUTHORIZED);
  }
  if (!email) {
    return res.status(401).json(NOT_AUTHORIZED);
  }

  const user = await models.User.findOne({
    $or: [{ email }, { "shops.staffEmail": email }],
  });
  const shop = user?.shops[0];

  if (!shop?.shop_id && req.path !== "/addUser") {
    return res.status(401).json(NOT_AUTHORIZED);
  }

  req.email = email;
  req.shop_id = shop?.shop_id;
  req.shopName = shop?.shopName;
  req.staffEmail = shop?.staffEmail;
  req.isOwner = user?.email === email;
  next();
};
