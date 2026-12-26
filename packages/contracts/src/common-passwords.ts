/**
 * Sprint 17 (D-144, decision 6): the most common passwords that the length rule alone would let through (8 characters or more), with the ones people in Pakistan
 * pick most. Lower case, compared by password-rules.ts whatever the capitals. To refuse one more, add it here: nothing else changes.
 */
export const COMMON_PASSWORDS: readonly string[] = [
  // Numbers and keyboard rows
  '12345678', '123456789', '1234567890', '12345678910', '123123123', '1234512345', '12341234', '11111111', '111111111', '22222222', '33333333',
  '44444444', '55555555', '66666666', '77777777', '88888888', '99999999', '00000000', '87654321', '987654321', '0987654321', '0123456789',
  '01234567', '11223344', '1122334455', '12121212', '11112222', '10203040', '123454321', '147258369', '789456123', '741852963', 'qwertyui',
  'qwertyuiop', 'qwerty12', 'qwerty123', 'qwerty1234', 'qwerty123456', '1qaz2wsx', '1q2w3e4r', '1q2w3e4r5t', 'q1w2e3r4', 'zaq12wsx', 'qazwsxedc',
  'qazwsx123', 'asdfghjk', 'asdfghjkl', 'asdf1234', 'asdfasdf', 'zxcvbnm123', '123qweasd', '123qwe123', 'qwe12345', 'asd12345',
  // Words everybody uses
  'password', 'password1', 'password123', 'password1234', 'password123456', 'password!', 'password@123', 'passw0rd', 'passw0rd1', 'p@ssw0rd',
  'p@ssword', 'p@ssw0rd1', 'p@ssw0rd123', 'pass1234', 'pass12345', 'pass123456', 'pass@123', 'mypassword', 'mypassword123', 'newpassword',
  'changeme', 'changeme123', 'passwordpassword', 'abc12345', 'abc123456', 'abcd1234', 'abcd12345', 'abcdefgh', 'abcdefghi', 'a1b2c3d4', 'aa123456',
  'a12345678', 'a123456789', '1234abcd', '12345abc', 'aaaaaaaa', 'iloveyou', 'iloveyou1', 'iloveyou2', 'iloveyou123', 'iloveu123', 'ilovepakistan',
  'loveyou123', 'lovelove', 'princess', 'princess1', 'princess123', 'sunshine', 'football', 'football123', 'superman', 'superman123', 'spiderman',
  'batman123', 'dragon123', 'monkey123', 'jennifer', 'computer', 'computer123', 'internet', 'samsung123', 'google123', 'facebook', 'facebook123',
  'whatsapp', 'whatever', 'trustno1', 'letmein1', 'letmein123', 'welcome1', 'welcome12', 'welcome123', 'welcome@123', 'master123', 'shadow123',
  'killer123', 'freedom1', 'liverpool', 'chelsea123', 'administrator', 'admin123', 'admin1234', 'admin@123', 'adminadmin', 'user1234', 'test1234',
  'testtest', 'testing123', 'secret123', 'login123', 'demo1234',
  // Pakistan
  'pakistan', 'pakistan1', 'pakistan12', 'pakistan123', 'pakistan786', 'pakistan1947', 'pakistan@123', 'pakistani', 'pakarmy123', 'pakistanzindabad',
  'ilovepak', 'karachi1', 'karachi12', 'karachi123', 'karachi786', 'lahore12', 'lahore123', 'lahore786', 'islamabad', 'islamabad1', 'islamabad123',
  'rawalpindi', 'rawalpindi123', 'peshawar', 'peshawar123', 'multan123', 'faisalabad', 'faisalabad123', 'quetta123', 'hyderabad', 'hyderabad123',
  'punjab123', 'kashmir123', 'allah123', 'allah1234', 'allah786', 'allahuakbar', 'allahakbar', 'bismillah', 'bismillah123', 'bismillah786',
  'bismillah@786', 'mashallah', 'mashallah123', 'inshallah', 'alhamdulillah', 'subhanallah', 'ramadan123', 'islam123', 'islam786', '786786786',
  '78678678', 'mohammad', 'muhammad', 'muhammad1', 'muhammad123', 'muhammad786', 'mohammad123', 'ahmed123', 'ahmad123', 'ali12345', 'ali123456',
  'ali786786', 'hassan123', 'hussain123', 'usman123', 'bilal123', 'hamza123', 'fatima123', 'ayesha123', 'abdullah', 'abdullah123', 'imran123',
  'imrankhan', 'imrankhan123', 'cricket123', 'assalam123', 'salam123', 'zindagi123', 'jaan1234',
];
