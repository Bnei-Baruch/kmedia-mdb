import { Popover } from '@headlessui/react';
import ToolbarPopoverButton from '../ToolbarPopoverButton';

import ToolbarBtnTooltip from '../ToolbarBtnTooltip';
import { AdditionsMode } from '../../../../../images/icons';
import AdditionsModeItems from './AdditionsModeItems';

const AdditionsModeBtn = () => (
  <Popover className="relative">
    {({ open }) => (
      <>
        <ToolbarPopoverButton textKey="additions.review" as="button">
          <ToolbarBtnTooltip
            textKey={'additions.review'}
            active={open}
            className="text_mark_on_select_btn no_stroke"
            icon={<AdditionsMode/>}
          />
        </ToolbarPopoverButton>
        <Popover.Panel className="sources-settings absolute z-10 mt-2">
          <AdditionsModeItems/>
        </Popover.Panel>
      </>
    )}
  </Popover>
);

export default AdditionsModeBtn;
