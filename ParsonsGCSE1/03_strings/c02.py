postcode = input("Enter a postcode: ")
# take spaces off the front and back only
# start
postcode = postcode.strip(" ")
postcode = postcode.replace(" ", "") #distractor
# end
# make every letter a capital
# start
postcode = postcode.upper()
postcode = postcode.isupper() #distractor
# end
print("Tidied: " + postcode)
print("Characters: " + str(len(postcode)))
