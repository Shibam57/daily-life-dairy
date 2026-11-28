const Data = require('../models/data.model');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validation');
const ok = (res,data,message,status=200) => res.status(status).json(new ApiResponse(status,data,message));
const ownerFields = '_id fullname username avatar';
const scope = req => ({_id:v.objectId(req.params.noteId,'Note ID'),owner:req.user._id});
const notFound = () => new ApiError(404,'Note not found');
function noteFields(body = {}) {
  const updates = {};
  if (body.title !== undefined) updates.title = v.text(body.title,'Title',3,50);
  if (body.description !== undefined) updates.description = v.text(body.description,'Description',1,50000);
  if (body.isPinned !== undefined) updates.isPinned = v.boolean(body.isPinned);
  return updates;
}
function listParams(query) {
  const page = v.integer(query.page ?? 1,'page',1,1000000);
  const limit = v.integer(query.limit ?? 10,'limit',1,100);
  const sortBy = query.sortBy ?? 'createdAt';
  const sortType = query.sortType ?? 'desc';
  if (!['createdAt','updatedAt','title','isPinned'].includes(sortBy)) throw new ApiError(400,'Invalid sortBy');
  if (!['asc','desc'].includes(sortType)) throw new ApiError(400,'Invalid sortType');
  const direction = sortType === 'asc' ? 1 : -1;
  return {skip:(page-1)*limit,limit,sort:{[sortBy]:direction,_id:direction}};
}
const addNote = asyncHandler(async(req,res) => {
  const fields = noteFields(req.body || {});
  if (!fields.title || !fields.description) throw new ApiError(400,'Title and description are required');
  const note = await Data.create({...fields,owner:req.user._id});
  return ok(res,note,'Note created successfully',201);
});
const updateNote = asyncHandler(async(req,res) => {
  const filter = scope(req);
  const fields = noteFields(req.body || {});
  if (!Object.keys(fields).length) throw new ApiError(400,'At least one note field is required');
  const note = await Data.findOneAndUpdate(filter,{$set:fields},{new:true,runValidators:true});
  if (!note) throw notFound();
  return ok(res,note,'Note updated successfully');
});
const deleteNote = asyncHandler(async(req,res) => {
  const note = await Data.findOneAndDelete(scope(req));
  if (!note) throw notFound();
  return ok(res,{},'Note deleted successfully');
});
const updateNotePinned = asyncHandler(async(req,res) => {
  const filter = scope(req);
  const isPinned = v.boolean(req.body?.isPinned);
  const note = await Data.findOneAndUpdate(filter,{$set:{isPinned}},{new:true,runValidators:true});
  if (!note) throw notFound();
  return ok(res,note,'Note pinned status updated successfully');
});
async function listNotes(req,res,searchRequired) {
  const {skip,limit,sort} = listParams(req.query);
  const filter = {owner:req.user._id};
  if (searchRequired || (req.query.query !== undefined && req.query.query !== '')) {
    const term = v.text(req.query.query,'Query',1,200);
    const regex = {$regex:v.escapeRegex(term),$options:'i'};
    filter.$or = [{title:regex},{description:regex}];
  }
  const query = Data.find(filter).sort(sort).skip(skip).limit(limit);
  // Preserve the original list/search owner representation for frontend compatibility.
  if (!searchRequired) query.populate('owner',ownerFields);
  const notes = await query;
  return ok(res,notes,'Notes fetched successfully');
}
const getAllNotes = asyncHandler((req,res) => listNotes(req,res,false));
const searchNotes = asyncHandler((req,res) => listNotes(req,res,true));
const getSingleNote = asyncHandler(async(req,res) => {
  const note = await Data.findOne(scope(req)).populate('owner',ownerFields);
  if (!note) throw notFound();
  return ok(res,note,'Note fetched successfully');
});
module.exports = {addNote,updateNote,deleteNote,updateNotePinned,getAllNotes,searchNotes,getSingleNote};
