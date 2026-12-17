firstName = input("Enter your first name: ")
surname = input("Enter your surname: ")
# start
username = firstName[0:3] + surname[0:3]
username = username + str(len(surname))
username = firstName[1:3] + surname[1:3] #distractor
username = username + len(surname) #distractor
# end
print("Your username is " + username.lower())
