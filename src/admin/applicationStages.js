export const stageLabels = {
  new: 'New', screening: 'Screening', shortlisted: 'Shortlisted', interview: 'Interview',
  offered: 'Offered', placed: 'Placed', closed: 'Closed',
};
export const nextStatuses = {
  new: ['screening', 'closed'],
  screening: ['shortlisted', 'closed'],
  shortlisted: ['screening', 'interview', 'closed'],
  interview: ['shortlisted', 'offered', 'closed'],
  offered: ['interview', 'placed', 'closed'],
  placed: ['closed'],
  closed: [],
};
