import { Fragment } from 'react';
import LocalDateTime from '../../../../shared/LocalDateTime';
import PropTypes from 'prop-types';
import dayjs from '../../../../../helpers/dayjs';

import { isEmpty } from '../../../../../helpers/utils';
import * as shapes from '../../../../shapes';
import twitterAvatar from '../../../../../images/ml_twitter_avatar.jpeg';
import { getTwitterLanguage, isLanguageRtl } from '../../../../../helpers/i18n-utils';

const screenNames = {
  Michael_Laitman: 'Михаэль Лайтман',
  laitman_co_il: 'מיכאל לייטמן',
  laitman: 'Michael Laitman',
  laitman_es: 'Michael Laitman',
};

const getBestVideoVariant = x => {
  const { video_info: { variants } } = x;
  if (isEmpty(variants)) {
    return null;
  }

  const playable = variants.filter(y => y.content_type.startsWith('video'));
  if (isEmpty(playable)) {
    return null;
  }

  let best = playable[0];
  for (let i = 1; i < playable.length; i++) {
    if (best.bitrate < playable[i].bitrate) {
      best = playable[i];
    }
  }

  return best;
};

const prepare = (raw, highlight) => {
  const { full_text: fullText, entities, extended_entities: exEntities } = raw;

  const replacements = [
    ...(entities.hashtags || []).map(x => ({ ...x, entityType: 'hashtag' })),
    ...(entities.urls || []).map(x => ({ ...x, entityType: 'url' })),
    ...(entities.user_mentions || []).map(x => ({ ...x, entityType: 'user_mention' })),
    ...(exEntities.media || []).map(x => ({ ...x, entityType: 'media' })),
  ];
  //TODO:For now use highlight of search result just if no media and etc in the tweeter because of complicate parsing with <em />
  if (replacements.length === 0) {
    return highlight || fullText;
  }

  replacements.sort((a, b) => {
    const { indices: [x] } = a;
    const { indices: [y] } = b;
    return x - y;
  });

  let html   = '';
  let offset = 0;
  replacements.forEach(x => {
    const { indices: [s, e], entityType } = x;

    html += fullText.slice(offset, s);

    switch (entityType) {
      case 'hashtag':
        html += `<a href="https://twitter.com/hashtag/${x.text}" target="_blank" rel="noopener noreferrer">#${x.text}</a>`;
        break;
      case 'url':
        html += `<a href="${x.expanded_url}" target="_blank" rel="noopener noreferrer">${x.display_url}</a>`;
        break;
      case 'user_mention':
        html += `<a href="https://twitter.com/${x.screen_name}" target="_blank" title="${x.name}" rel="noopener noreferrer">@${x.screen_name}</a>`;
        break;
      case 'media':
        switch (x.type) {
          case 'photo':
            html += `<img class="tweet--media" src="${x.media_url_https}" alt="${x.ext_alt_text}" />`;
            break;
          case 'video': {
            const variant = getBestVideoVariant(x);
            if (variant) {
              html += `<video controls playsinline preload="none" poster="${x.media_url_https}" class="tweet--media" src="${variant.url}" />`;
            } else {
              html += fullText.slice(s, e);
            }

            break;
          }

          default:
            html += fullText.slice(s, e);
            break;
        }

        break;
      default:
        html += fullText.slice(s, e);
        break;
    }

    offset = e;
  });

  if (offset < fullText.length) {
    html += fullText.slice(offset);
  }

  html = html.replace(/\n/, '<br/>');

  return html;
};

const TwitterFeed = ({ snippetVersion = false, withDivider = true, twitter = null, highlight }) => {
  if (!twitter) {
    return null;
  }

  const language = getTwitterLanguage(twitter.username);
  const isRtl    = isLanguageRtl(language);
  const position = isRtl ? 'right' : 'left';

  const { username, twitter_id: tID, created_at: ts, raw } = twitter;
  const mts                                                = dayjs(ts);
  const screenName                                         = screenNames[username];

  const url = snippetVersion
    ? `https://twitter.com/${username}/status/${tID}`
    : `https://twitter.com/${username}`;

  return (
    <Fragment>
      <div key={tID} className="tweet py-2">
        <div>
          <div className="tweet-title-wrapper flex items-center gap-2 font-bold">
            {
              snippetVersion
                ? <img className="twitter-avatar w-8 h-8 rounded-full" src={twitterAvatar} alt="" />
                : null
            }
            <a href={url} target="_blank" rel="noopener noreferrer" className="tweet-title">
              {screenName}
              <span className="tweet--username">
                  @
                {username}
              </span>
            </a>
            {
              !snippetVersion
                ? (
                  <span className="small text-gray-500 ml-auto">
                    <a
                      href={`https://twitter.com/${username}/status/${tID}`}
                      title={mts.format('lll')}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <LocalDateTime ts={ts} />
                    </a>
                  </span>
                )
                : null
            }
          </div>
          <div className="mt-1 wrap-break-word" style={{ textAlign: position, direction: isRtl ? 'rtl' : 'ltr' }}>
            <div dangerouslySetInnerHTML={{ __html: prepare(raw, highlight) }} />
            {
              snippetVersion
                ? <div className="tweet-friendly-date">{mts.fromNow()}</div>
                : null
            }
          </div>
        </div>
      </div>
      {
        snippetVersion && withDivider
          ? <hr className="border-0 border-t border-gray-200 my-0" />
          : null
      }
    </Fragment>
  );
};

TwitterFeed.propTypes = {
  twitter: shapes.Tweet,
  snippetVersion: PropTypes.bool,
  withDivider: PropTypes.bool,
  highlight: PropTypes.string
};

export default TwitterFeed;
