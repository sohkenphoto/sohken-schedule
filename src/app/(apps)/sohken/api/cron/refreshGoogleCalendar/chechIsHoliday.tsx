import {Days} from '@class/Days/Days'
import {formatDate} from '@class/Days/date-utils/formatters'

export const chechIsHoliday = ({holidays, date, forcedWorkDays = []}: {holidays: any[]; date: Date; forcedWorkDays?: any[]}) => {
  // 出勤日強制指定されている場合は勤務日扱い
  const isForcedWorkDay = forcedWorkDays.some(f => Days.validate.isSameDate(f.date, date))
  if (isForcedWorkDay) {
    return false
  }

  const isHoliday = holidays.find(h => {
    return Days.validate.isSameDate(h.date, date)
  })
  return isHoliday || formatDate(date, 'ddd') === '日'
}
