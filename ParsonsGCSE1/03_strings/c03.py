email = input("Enter your email address: ")
# start
at = email.find("@")
name = email[0:at]
name = email[0:at + 1] #distractor
# end
print("Name: " + name)
# start
domain = email[at + 1:len(email)]
domain = email[at:len(email)] #distractor
# end
print("Domain: " + domain)
