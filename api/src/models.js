import mongoose from "mongoose";

const itemSchema = new mongoose.Schema(
  {
    value: {
      type: Number,
      require: true,
    },
    paymentMethod: {
      type: String,
      require: false,
    },
    type: {
      type: String,
      require: true
    },
    voucherType: {
      type: String,
      require: false
    },
    paymentStatus: {
      type: String,
      require: false
    },
    breakdown: {
      lenses: {
        type: Number,
        require: false,
      },
      accessories: {
        type: Number,
        require: false,
      },
      fees: {
        type: Number,
        require: false,
      },
    },
    details: {
      type: String,
      require: false,
    },
    dateTime: {
      type: Date,
      require: false,
    },
    user: {
      type: String,
      require: false,
    },
    shop_id: {
      type: String,
      require: true,
    }
  },
  { collection: "items" }
);

const tillFloatSchema = new mongoose.Schema(
  {
    value: {
      type: Number,
      require: false,
    },
    dateTime: {
      type: Date,
      require: false,
    },
    shop_id: {
      type: String,
      require: true,
    }
  },
  { collection: "tillFloat" }
);

const notificationsSchema = new mongoose.Schema(
  {
    message: {
      type: String,
      require: false,
    },
    dateTime: {
      type: Date,
      require: false,
    },
    shop_id: {
      type: String,
      require: true,
    }
  },
  { collection: "notifications" }
);

const teamMembersSchema = new mongoose.Schema(
  {
    shop_id: {
      type: String,
      require: true,
    },
    name: {
      type: String,
      require: true,
    },
  },
  { collection: "teamMembers" });


const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      require: true,
    },
    joined: {
      type: Date,
      require: true,
    },
    shops: [{
      shop_id: String,
      shopName: String,
      staffEmail: String
    }]
  },
  { collection: "users" }
);

const voucherSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      require: true,
    },
    value: {
      type: Number,
      require: true,
    },
    vouchers: [{
      type: {
        type: String,
        require: true,
      },
      value: {
        type: Number,
        require: true,
      },
      vouchers: [{
        type: {
          type: String,
          require: true,
        },
        value: {
          type: Number,
          require: true,
        }
      }]
    }]
  },
  { collection: "vouchers" });

export const createModels = (connection) => ({
  Item: connection.model("Item", itemSchema),
  TillFloat: connection.model("TillFloat", tillFloatSchema),
  Notification: connection.model("Notifications", notificationsSchema),
  TeamMember: connection.model("TeamMembers", teamMembersSchema),
  User: connection.model("Users", userSchema),
  Voucher: connection.model("Vouchers", voucherSchema),
});
