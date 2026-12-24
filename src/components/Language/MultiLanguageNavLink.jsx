import { useLocation } from 'react-router';
import { NavLink as BaseNavLink } from 'react-router-dom';
import { getToWithLanguage } from '../../helpers/url';

/**
 * Use this component instead of react-router-dom's NavLink to keep the current language in the destination route
 */

const NavLink = (
  {
    activeClassName,
    activeStyle,
    to = undefined,
    language = '',
    contentLanguage = undefined,
    // eslint-disable-next-line no-unused-vars
    staticContext: _staticContext,
    className = undefined,
    style = undefined,
    ref,
    ...rest
  }
) => {
  const location       = useLocation();
  const toWithLanguage = getToWithLanguage(to, location, language, contentLanguage);

  return <BaseNavLink
    ref={ref}
    {...rest}
    to={toWithLanguage}
    className={({ isActive }) =>
      [
        className,
        isActive ? activeClassName : null
      ]
        .filter(Boolean)
        .join(' ')
    }
    style={({ isActive }) => ({
      ...style,
      ...(isActive ? activeStyle : null)
    })}
  />;
};

export default NavLink;
