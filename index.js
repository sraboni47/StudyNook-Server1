const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const uri = process.env.MONGODB_URL;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    // await client.connect();

    const db = client.db("studynook");

    const roomsCollection = db.collection("rooms");
    const bookingCollection = db.collection("bookings");

    // =========================
    // ROOMS
    // =========================

    // Get all rooms
    app.get("/rooms", async (req, res) => {
      try {
        const { search, amenities, latest } = req.query;

        const query = {};

        // Search by room name
        if (search) {
          query.roomName = {
            $regex: search,
            $options: "i",
          };
        }

        // Filter by amenities
        if (amenities) {
          const amenitiesArray = amenities.split(",");

          query.amenities = {
            $in: amenitiesArray,
          };
        }

        let cursor = roomsCollection.find(query);

        // Latest 6 rooms
        if (latest === "true") {
          cursor = cursor.sort({ _id: -1 }).limit(6);
        }

        const result = await cursor.toArray();

        res.json(result);
      } catch (err) {
        res.status(500).json({
          message: err.message,
        });
      }
    });

    // My Listings
    app.get("/my-listings/:hostEmail", async (req, res) => {
      const result = await roomsCollection
        .find({ hostEmail: req.params.hostEmail })
        .toArray();
      res.json(result);
    });

    // Add room
  app.post("/addroom", async (req, res) => {
  const roomData = req.body;

  roomData.bookingCount = 0;

  const result = await roomsCollection.insertOne(roomData);

  res.json(result);
});

    // Get single room

    app.get("/my-listings", async (req, res) => {
      res.send([]);
    });

    app.get("/rooms/:id", async (req, res) => {
      const { id } = req.params;

      const result = await roomsCollection.findOne({
        _id: new ObjectId(id),
      });

      res.json(result);
    });

    // Update room
    app.put("/rooms/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const updatedRoom = req.body;

        const result = await roomsCollection.updateOne(
          {
            _id: new ObjectId(id),
          },
          {
            $set: updatedRoom,
          },
        );

        res.json(result);
      } catch (error) {
        console.log(error);
        res.status(500).json({
          error: error.message,
        });
      }
    });

    // Delete room
    app.delete("/rooms/:id", async (req, res) => {
      try {
        const { id } = req.params;

        const result = await roomsCollection.deleteOne({
          _id: new ObjectId(id),
        });

        res.json(result);
      } catch (error) {
        console.log(error);
        res.status(500).json({
          error: error.message,
        });
      }
    });

    // =========================
    // BOOKINGS
    // =========================

    app.post("/bookings", async (req, res) => {
      try {
        const bookingData = req.body;

        const { roomId, date, startTime, endTime } = bookingData;

        const conflict = await bookingCollection.findOne({
          roomId,
          date,
          status: "confirmed",
          $or: [
            {
              startTime: {
                $lt: endTime,
              },
              endTime: {
                $gt: startTime,
              },
            },
          ],
        });

        if (conflict) {
          return res.status(400).json({
            message: "This room is already booked for the selected time.",
          });
        }

        const result = await bookingCollection.insertOne(bookingData);

        await roomsCollection.updateOne(
          {
            _id: new ObjectId(roomId),
          },
          {
            $inc: {
              bookingCount: 1,
            },
          },
        );

        res.json(result);
      } catch (error) {
        console.log(error);

        res.status(500).json({
          message: error.message,
        });
      }
    });

    app.get("/bookings", async (req, res) => {
      const result = await bookingCollection.find().toArray();

      res.json(result);
    });

    app.get("/bookings/:id", async (req, res) => {
      const { id } = req.params;

      const result = await bookingCollection.findOne({
        _id: new ObjectId(id),
      });

      res.json(result);
    });

    app.patch("/bookings/:id", async (req, res) => {
      const { id } = req.params;

      const booking = await bookingCollection.findOne({
        _id: new ObjectId(id),
      });

      const result = await bookingCollection.updateOne(
        {
          _id: new ObjectId(id),
        },
        {
          $set: {
            status: "cancelled",
          },
        },
      );

      if (booking) {
        await roomsCollection.updateOne(
          {
            _id: new ObjectId(booking.roomId),
          },
          {
            $inc: {
              bookingCount: -1,
            },
          },
        );
      }

      res.json(result);
    });

   app.delete("/bookings/:id", async (req, res) => {
  const id = req.params.id;

  const result = await bookingCollection.deleteOne({
    _id: new ObjectId(id),
  });

  res.send(result);
});
    // await client.db("admin").command({ ping: 1 });

    console.log("MongoDB connected successfully");
  } catch (error) {
    console.log(error);
  }
}

run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Server is running fine");
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
