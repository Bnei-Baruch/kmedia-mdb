import { useContext } from 'react';

import { DeviceInfoContext } from '../../../helpers/app-contexts';
import { noop } from '../../../helpers/utils';
import ButtonDayPickerDesktop from './ButtonDayPickerDesktop';
import ButtonDayPickerMobile from './ButtonDayPickerMobile';

const ButtonDayPicker = ({ value = null, label = '', onDayChange = noop, withLabel }) => {
  const { isMobile } = useContext(DeviceInfoContext);

  return isMobile
    ? <ButtonDayPickerMobile value={value} label={label} onDayChange={onDayChange} withLabel={withLabel} />
    : <ButtonDayPickerDesktop value={value} label={label} onDayChange={onDayChange} />;
};

export default ButtonDayPicker;
