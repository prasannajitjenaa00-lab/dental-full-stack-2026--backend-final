const asyncHandler = require("./asyncHandler");
const ApiError = require("./ApiError");

/**
 * Generic CRUD factory. Keeps controllers for simple resources
 * (Doctor, Service, Review, Gallery) short and consistent.
 * Complex resources (Appointment, Patient, Report, Bill) use their
 * own dedicated controllers instead.
 */
function crudFactory(Model, { searchFields = [], defaultSort = "-createdAt" } = {}) {
  const getAll = asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, search = "", sort = defaultSort, ...filters } = req.query;

    const query = { ...filters };
    if (search && searchFields.length) {
      query.$or = searchFields.map((f) => ({ [f]: { $regex: search, $options: "i" } }));
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

    const [items, total] = await Promise.all([
      Model.find(query)
        .sort(sort)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Model.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: items,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    });
  });

  const getOne = asyncHandler(async (req, res) => {
    const doc = await Model.findById(req.params.id);
    if (!doc) throw new ApiError(404, `${Model.modelName} not found`);
    res.json({ success: true, data: doc });
  });

  const createOne = asyncHandler(async (req, res) => {
    const doc = await Model.create(req.body);
    res.status(201).json({ success: true, data: doc });
  });

  const updateOne = asyncHandler(async (req, res) => {
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!doc) throw new ApiError(404, `${Model.modelName} not found`);
    res.json({ success: true, data: doc });
  });

  const deleteOne = asyncHandler(async (req, res) => {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) throw new ApiError(404, `${Model.modelName} not found`);
    res.json({ success: true, data: {} });
  });

  return { getAll, getOne, createOne, updateOne, deleteOne };
}

module.exports = crudFactory;
